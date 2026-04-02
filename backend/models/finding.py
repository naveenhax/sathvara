from pydantic import BaseModel


class Finding(BaseModel):
    project_id: str
    scan_id: str
    type: str       # xss_reflected | sqli_error | sqli_timebased | nosqli | ssrf |
                    # lfi | open_redirect | cors_misconfiguration |
                    # prototype_pollution | git_exposure | js_secret | nuclei | subdomain
    url: str
    severity: str   # critical | high | medium | low | info
    detail: str
    tool: str
