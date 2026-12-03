"""Generate TypeScript public API types from the runtime OpenAPI document."""
import json
import sys
from pathlib import Path

PUBLIC = {
    "Achievement", "AchievementPage", "Article", "ArticleBlock", "ArticlePage", "Asset", "Client", "ContactInput",
    "ContactReceipt", "Experience", "ExperiencePage", "Profile", "Project", "ProjectPage",
    "ProjectReference", "Research", "ResearchPage", "Service", "ServicePage", "Settings",
    "Skill", "SkillPage",
}


def ts(schema):
    if "$ref" in schema:
        return schema["$ref"].rsplit("/", 1)[-1]
    if "anyOf" in schema:
        return " | ".join(ts(option) for option in schema["anyOf"])
    if "enum" in schema:
        return " | ".join(map(json.dumps, schema["enum"]))
    if "const" in schema:
        return json.dumps(schema["const"])
    match schema.get("type"):
        case "string" | "boolean" | "null" as scalar:
            return scalar
        case "number" | "integer":
            return "number"
        case "array":
            return f"Array<{ts(schema['items'])}>"
        case "object":
            return f"Record<string, {ts(schema.get('additionalProperties', {}))}>"
        case _:
            return "unknown"


def types(components):
    for name in sorted(PUBLIC):
        schema = components[name]
        required = set(schema.get("required", []))
        yield f"export interface {name} {{"
        for prop, field in schema["properties"].items():
            yield f"  {prop}{'' if prop in required else '?'}: {ts(field)};"
        yield "}\n"


document = json.load(sys.stdin)
output = "// Generated from FastAPI OpenAPI by scripts/generate-public-contract.py.\n\n"
output += "\n".join(types(document["components"]["schemas"]))
Path("frontend/lib/public-contract.ts").write_text(output, encoding="utf-8")
