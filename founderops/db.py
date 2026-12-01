"""Persistence layer: MongoDB Atlas (pymongo AsyncMongoClient) with local JSON fallback."""
from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Optional, Protocol

from founderops.config import Settings
from founderops.models import MissionRun, utc_now_iso


class MissionRepository(Protocol):
    backend_name: str

    async def ping(self) -> bool: ...
    async def save(self, mission: MissionRun) -> MissionRun: ...
    async def get(self, mission_id: str) -> Optional[MissionRun]: ...
    async def list_all(self, limit: int = 25) -> list[MissionRun]: ...
    async def delete(self, mission_id: str) -> bool: ...
    async def close(self) -> None: ...


class MongoMissionRepository:
    """Async MongoDB Atlas repository backed by official PyMongo AsyncMongoClient."""

    backend_name = "mongodb"

    def __init__(self, uri: str, db_name: str) -> None:
        from pymongo import AsyncMongoClient

        self._client = AsyncMongoClient(uri, serverSelectionTimeoutMS=5000)
        self._db = self._client[db_name]
        self._collection = self._db["missions"]

    async def ping(self) -> bool:
        await self._client.admin.command("ping")
        return True

    async def save(self, mission: MissionRun) -> MissionRun:
        mission.updated_at = utc_now_iso()
        doc = mission.model_dump(mode="json")
        doc["_id"] = mission.mission_id
        await self._collection.replace_one(
            {"_id": mission.mission_id},
            doc,
            upsert=True,
        )
        return mission

    async def get(self, mission_id: str) -> Optional[MissionRun]:
        doc = await self._collection.find_one({"_id": mission_id})
        if not doc:
            return None
        doc.pop("_id", None)
        return MissionRun.model_validate(doc)

    async def list_all(self, limit: int = 25) -> list[MissionRun]:
        cursor = self._collection.find().sort("created_at", -1).limit(limit)
        results: list[MissionRun] = []
        async for doc in cursor:
            doc.pop("_id", None)
            results.append(MissionRun.model_validate(doc))
        return results

    async def delete(self, mission_id: str) -> bool:
        res = await self._collection.delete_one({"_id": mission_id})
        return res.deleted_count > 0

    async def close(self) -> None:
        await self._client.close()


class LocalJsonMissionRepository:
    """Thread/async-safe local JSON persistence used when MONGODB_URI is not configured."""

    backend_name = "local_json"

    def __init__(self, file_path: Path) -> None:
        self._path = file_path
        self._lock = asyncio.Lock()
        self._path.parent.mkdir(parents=True, exist_ok=True)
        if not self._path.exists():
            self._path.write_text("{}", encoding="utf-8")

    def _read_all_sync(self) -> dict[str, dict]:
        if not self._path.exists():
            return {}
        raw = self._path.read_text(encoding="utf-8").strip()
        if not raw:
            return {}
        return json.loads(raw)

    def _write_all_sync(self, data: dict[str, dict]) -> None:
        tmp = self._path.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(self._path)

    async def ping(self) -> bool:
        return self._path.parent.exists()

    async def save(self, mission: MissionRun) -> MissionRun:
        mission.updated_at = utc_now_iso()
        async with self._lock:
            data = self._read_all_sync()
            data[mission.mission_id] = mission.model_dump(mode="json")
            self._write_all_sync(data)
        return mission

    async def get(self, mission_id: str) -> Optional[MissionRun]:
        async with self._lock:
            data = self._read_all_sync()
            raw = data.get(mission_id)
        return MissionRun.model_validate(raw) if raw else None

    async def list_all(self, limit: int = 25) -> list[MissionRun]:
        async with self._lock:
            data = self._read_all_sync()
        missions = [MissionRun.model_validate(v) for v in data.values()]
        missions.sort(key=lambda m: m.created_at, reverse=True)
        return missions[:limit]

    async def delete(self, mission_id: str) -> bool:
        async with self._lock:
            data = self._read_all_sync()
            existed = mission_id in data
            if existed:
                del data[mission_id]
                self._write_all_sync(data)
        return existed

    async def close(self) -> None:
        return None


def create_repository(settings: Settings) -> MissionRepository:
    if settings.mongodb_uri.strip():
        return MongoMissionRepository(settings.mongodb_uri.strip(), settings.mongodb_db_name)
    return LocalJsonMissionRepository(settings.local_store_path)
