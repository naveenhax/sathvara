from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
import os
import certifi

load_dotenv()
_client = None


async def get_db():
    global _client
    if not _client:
        _client = AsyncIOMotorClient(
            os.getenv("MONGO_URI", "mongodb://localhost:27017"),
            tlsCAFile=certifi.where()
        )
    return _client[os.getenv("DB_NAME", "sathvara")]
