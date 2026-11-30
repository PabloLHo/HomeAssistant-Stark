"""Read-only MCP inventory, with supplementary native dashboard metadata."""
import collections
import datetime as dt
import json
import pathlib

from ha_client import HA


def main():
    output = pathlib.Path(__file__).resolve().parents[1] / "artifacts" / "home-audit.json"
    result = {"captured_at": dt.datetime.now(dt.timezone.utc).isoformat()}
    with HA() as ha:
        result["mcp"] = ha.mcp("initialize", {
            "protocolVersion": "2025-03-26", "capabilities": {},
            "clientInfo": {"name": "STARK home audit", "version": "1.0"},
        })
        calls = [
            ("system", "system_health__get_system_info", {}),
            ("integrations", "config__get_config_entries", {}),
            ("logs", "system_log__get_entries", {"limit": 30}),
            ("live", "homeassistant__GetLiveContext", {}),
            ("areas", "search__search", {"query": "Salón", "type": "area"}),
            ("automations", "search__search", {"query": "Stark", "type": "automation"}),
            ("scripts", "search__search", {"query": "Stark", "type": "script"}),
            ("scenes", "search__search", {"query": "Stark", "type": "scene"}),
        ]
        for key, name, args in calls:
            result[key] = ha.tool(name, args)
            print(json.dumps({key: result[key]}, ensure_ascii=False), flush=True)
            page = result[key]
            # The MCP search tool returns at most five matches per page.
            if isinstance(page, dict) and args.get("type") in page:
                section = args["type"]
                while page[section].get("next_offset") is not None:
                    page = ha.tool(name, {**args, "offset": page[section]["next_offset"]})
                    if not isinstance(page, dict) or section not in page:
                        break
                    result[key][section]["results"].update(page[section]["results"])
                    result[key][section]["next_offset"] = page[section].get("next_offset")
        states = ha.get("/api/states")
        result["states"] = [
            {"entity_id": s["entity_id"], "state": s["state"],
             "last_changed": s.get("last_changed"), "last_updated": s.get("last_updated"),
             "attributes": {k: v for k, v in s["attributes"].items()
                            if k in {"friendly_name", "device_class", "unit_of_measurement", "id", "last_triggered", "restored", "duration", "finishes_at", "last_success", "available", "state_class"}}}
            for s in states
        ]
        print(json.dumps({"domain_counts": dict(collections.Counter(s["entity_id"].split(".")[0] for s in states))}, ensure_ascii=False), flush=True)
        result["dashboards"] = ha.ws("lovelace/dashboards/list")
        print(json.dumps({"dashboards": result["dashboards"]}, ensure_ascii=False), flush=True)
        result["dashboard_configs"] = {}
        for dashboard in result["dashboards"]:
            path = dashboard.get("url_path")
            if path and "stark" in path:
                result["dashboard_configs"][path] = ha.ws("lovelace/config", url_path=path)
        result["repairs"] = ha.ws("repairs/list_issues")
        result["area_registry"] = ha.ws("config/area_registry/list")
        print(json.dumps({"repairs": result["repairs"]}, ensure_ascii=False), flush=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({"saved": str(output)}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
