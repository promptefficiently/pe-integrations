"""Runs the Langflow components against a fake PE server (no network)."""
import prompt_efficiently_langflow as m

used = []
def fake(path, token=None, data=None, timeout=25):
    if path == "/api/verify-code":
        return (200, {"ok": True, "token": "tok1"}) if data["code"] == "123456" else (400, {})
    if path == "/api/session":
        return (200, {}) if token == "tok1" else (401, {})
    if path == "/api/usage":
        used.append(1)
        return (200, {"pro": False, "remaining": 5 - len(used)})
    if path == "/api/rewrite":
        return (200, {"rewrite": "shorter", "unchanged": False})
    if path == "/api/send-code":
        return (200, {"ok": True})
    return (404, {})
m._request = fake

est = m.PromptEfficientlyEstimate()
est.set_attributes({"prompt": "Build me a landing page for a dog walker", "platform": "lovable", "size": "medium", "plan": "", "email": "A@b.com", "signin_code": "123456"})
out = est.run_estimate().data
assert out["platform"] == "Lovable" and out["account"]["freeEstimatesLeftToday"] == 4, out
est2 = m.PromptEfficientlyEstimate()
est2.set_attributes({"prompt": "what is rag?", "platform": "higgsfield", "size": "small", "plan": "free", "email": "a@b.com", "signin_code": ""})
assert "messages" in est2.run_estimate().data["estimate"]
rw = m.PromptEfficientlyRewrite()
rw.set_attributes({"prompt": "please kindly write a function", "mode": "shorter", "consent": True, "email": "a@b.com", "signin_code": ""})
assert rw.run_rewrite().data["rewrite"] == "shorter"
rw.set_attributes({"consent": False})
try:
    rw.run_rewrite(); raise SystemExit("consent not enforced")
except m.PEError:
    pass
sc = m.PromptEfficientlySendCode(); sc.set_attributes({"email": "a@b.com"})
assert sc.run_send().data["sent"]
print("langflow component tests passed")
