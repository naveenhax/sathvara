from pydantic import BaseModel
from typing import List


class ScanCreate(BaseModel):
    project_id: str
    domain: str
    modules: List[str]
    # modules choices: recon xss sqli ssrf lfi redirect cors
    #                  proto_pollution git_exposure js_secrets nuclei
