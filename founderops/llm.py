"""Constrained Gemini structured-JSON client with bounded retries and real token usage tracking."""
from __future__ import annotations

import asyncio
from typing import Protocol, TypeVar

from pydantic import BaseModel

from founderops.config import Settings
from founderops.models import TokenUsage

T = TypeVar("T", bound=BaseModel)


class LLMClient(Protocol):
    async def generate_structured(
        self,
        prompt: str,
        schema: type[T],
        temperature: float = 0.1,
    ) -> tuple[T, TokenUsage]: ...


def _extract_usage(response) -> TokenUsage:
    meta = getattr(response, "usage_metadata", None)
    if not meta:
        return TokenUsage(prompt_tokens=0, candidates_tokens=0, total_tokens=0, measured=False)
    prompt_t = int(getattr(meta, "prompt_token_count", 0) or 0)
    cand_t = int(getattr(meta, "candidates_token_count", 0) or 0)
    total_t = int(getattr(meta, "total_token_count", 0) or (prompt_t + cand_t))
    return TokenUsage(
        prompt_tokens=prompt_t,
        candidates_tokens=cand_t,
        total_tokens=total_t,
        measured=total_t > 0,
    )


def merge_token_usage(usages: list[TokenUsage]) -> TokenUsage:
    measured_items = [u for u in usages if u and u.measured]
    if not measured_items:
        return TokenUsage(prompt_tokens=0, candidates_tokens=0, total_tokens=0, measured=False)
    return TokenUsage(
        prompt_tokens=sum(u.prompt_tokens for u in measured_items),
        candidates_tokens=sum(u.candidates_tokens for u in measured_items),
        total_tokens=sum(u.total_tokens for u in measured_items),
        measured=True,
    )


class GeminiStructuredClient:
    """Gemini 2.5 Flash structured JSON client enforcing max retries and measured telemetry."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _call_sync(self, model_name: str, prompt: str, schema: type[T], temperature: float) -> tuple[T, TokenUsage]:
        api_key = self._settings.gemini_api_key.strip()
        if not api_key:
            raise RuntimeError(
                "GEMINI_API_KEY is not configured in .env. Add GEMINI_API_KEY locally to run live LLM stages."
            )
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=schema,
                temperature=temperature,
            ),
        )
        if not response.text:
            raise RuntimeError("Gemini returned an empty response body.")
        parsed = schema.model_validate_json(response.text)
        usage = _extract_usage(response)
        return parsed, usage

    def _model_candidates(self) -> list[str]:
        raw = [self._settings.gemini_model] + [
            m.strip() for m in self._settings.gemini_fallback_models.split(",") if m.strip()
        ]
        seen: set[str] = set()
        out: list[str] = []
        for m in raw:
            if m and m not in seen:
                seen.add(m)
                out.append(m)
        return out

    async def generate_structured(
        self,
        prompt: str,
        schema: type[T],
        temperature: float = 0.1,
    ) -> tuple[T, TokenUsage]:
        models = self._model_candidates()
        attempts_per_model = max(1, self._settings.max_llm_retries)
        last_exc: Exception | None = None
        for model_name in models:
            for attempt in range(1, attempts_per_model + 1):
                try:
                    return await asyncio.to_thread(self._call_sync, model_name, prompt, schema, temperature)
                except Exception as exc:
                    last_exc = exc
                    err_text = str(exc)
                    # Immediately fail over to next model on 404/503 availability errors
                    if "404" in err_text or "503" in err_text or "UNAVAILABLE" in err_text:
                        break
                    if attempt < attempts_per_model:
                        await asyncio.sleep(0.6 * attempt)
        assert last_exc is not None
        raise last_exc
