from pydantic import BaseModel
from typing import Optional, List


class ProjectCreate(BaseModel):
    name: str
    domain: str
    description: Optional[str] = ""
    tags: List[str] = []


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    domain: Optional[str] = None
    description: Optional[str] = None
    tags: Optional[List[str]] = None
