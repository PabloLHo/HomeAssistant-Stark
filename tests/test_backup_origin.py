import json
from pathlib import Path
import sys
from unittest import TestCase
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).parents[1] / "tools"))
from sync_backups import resolve_origin


class OriginTests(TestCase):
    def test_native_automatic_filename_and_timezone(self):
        ha = Mock()
        filename = "automatic_backup_2026_11_1_2026-11-16_16.49_54583343.tar"
        ha.editor.side_effect = [
            {"content": [{"name": filename, "type": "file", "size": 100}]},
            {"returncode": 0, "stdout": json.dumps({"name": "Automatic backup", "date": "2026-11-16T16:49:54.583343+01:00"})},
        ]
        result = resolve_origin(ha, {"slug": "8917c749", "name": "Automatic backup", "date": "2026-11-16T15:49:54.590051+00:00", "size_bytes": 100})
        self.assertEqual(result, "/backup/" + filename)

    def test_direct_supervisor_filename(self):
        ha = Mock()
        ha.editor.return_value = {"content": [{"name": "c2039d6d.tar", "type": "file", "size": 100}]}
        self.assertEqual(resolve_origin(ha, {"slug": "c2039d6d"}), "/backup/c2039d6d.tar")

    def test_different_backup_is_not_selected_only_by_size(self):
        ha = Mock()
        ha.editor.side_effect = [
            {"content": [{"name": "other.tar", "type": "file", "size": 100}]},
            {"returncode": 0, "stdout": json.dumps({"name": "Other", "date": "2026-11-16T16:49:54+01:00"})},
            {"returncode": 1},
        ]
        with self.assertRaises(RuntimeError):
            resolve_origin(ha, {"slug": "8917c749", "name": "Automatic backup", "date": "2026-11-16T15:49:54+00:00", "size_bytes": 100})
