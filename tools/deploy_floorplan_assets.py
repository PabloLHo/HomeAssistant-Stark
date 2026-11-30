"""Publish the pinned floorplan release and the sample model to Home Assistant."""
from hashlib import sha256
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import ProxyHandler, build_opener

from deploy_experiences import FLOORPLAN_RESOURCE, require_ok
from ha_client import HA, BASE


ROOT = Path(__file__).resolve().parents[1] / "floorplan"
REMOTE_DIRECTORY = "/homeassistant/www/stark"
PUBLIC_DIRECTORY = "/local/stark"
FILES = {
    "floorplan-viewer-2.12.4.js": "vendor/Home-Assistant-3D-Floorplan.js",
    "floorplan-three-2.12.4.min.js": "vendor/three.bundle.min.js",
    "floorplan-LICENSE.txt": "vendor/LICENSE",
    "plano-ejemplo.glb": "plano-ejemplo.glb",
}
RELEASE_DIGESTS = {
    "floorplan-viewer-2.12.4.js": "4b6188e35ee4a1b304d207d799d0b95e54be9cdd9cde2c92df17160c81547e07",
    "floorplan-three-2.12.4.min.js": "704f2e5529d70595e7859d67822dbc204aa2d199e0503bc4e5b0e9e6e13dc2c7",
}


def main():
    opener = build_opener(ProxyHandler({}))

    def read_remote(filename):
        try:
            with opener.open(f"{BASE}{PUBLIC_DIRECTORY}/{filename}", timeout=25) as response:
                return response.read()
        except HTTPError as error:
            if error.code != 404:
                raise
            return None

    with HA() as ha:
        for filename, origin in FILES.items():
            payload = (ROOT / origin).read_bytes()
            if filename in RELEASE_DIGESTS and sha256(payload).hexdigest() != RELEASE_DIGESTS[filename]:
                raise RuntimeError(f"Unexpected release digest for {filename}")
            active = read_remote(filename)
            if active != payload:
                if active is not None:
                    raise RuntimeError(f"Another file already exists at {filename}")
                result = ha.editor_upload(REMOTE_DIRECTORY, filename, payload)
                require_ok(result, "Floorplan upload")
                if read_remote(filename) != payload:
                    raise RuntimeError(f"Readback mismatch for {filename}")
            print(f"{filename} ({len(payload)} bytes)", flush=True)
        resources = ha.ws("lovelace/resources")
        if not any(entry["url"].split("?")[0] == FLOORPLAN_RESOURCE and entry["type"] == "module" for entry in resources):
            require_ok(ha.ws("lovelace/resources/create", res_type="module", url=FLOORPLAN_RESOURCE), "Floorplan resource")


if __name__ == "__main__":
    main()
