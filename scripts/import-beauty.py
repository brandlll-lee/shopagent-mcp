"""Select reviewed records from the official tab-separated gzip export."""

import csv
import datetime
import gzip
import hashlib
import json
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE_URL = "https://static.openbeautyfacts.org/data/en.openbeautyfacts.org.products.csv.gz"
source = pathlib.Path(sys.argv[1])
if not source.exists():
    source.parent.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(SOURCE_URL, headers={"User-Agent": "ShopAgentMCP/0.1 (https://github.com/brandlll-lee/shopagent-mcp)"})
    with urllib.request.urlopen(request, timeout=60) as response, source.open("wb") as target:
        while chunk := response.read(1024 * 1024):
            target.write(chunk)

review = json.loads((ROOT / "data/review.json").read_text(encoding="utf-8"))
requested = {item["code"] for item in review}
fields = ["code", "product_name", "brands_en", "brands_tags", "quantity", "categories_tags", "ingredients_text", "last_modified_t"]
selected = {}
with gzip.open(source, "rt", encoding="utf-8", newline="") as handle:
    for row in csv.DictReader(handle, delimiter="\t"):
        if row.get("code") in requested:
            if row["code"] in selected:
                raise ValueError("Duplicate source barcode")
            selected[row["code"]] = {key: row.get(key) or "" for key in fields}
if set(selected) != requested:
    raise ValueError("Reviewed barcodes are missing from this export")
for item in review:
    if item["category_evidence"] not in selected[item["code"]]["categories_tags"].split(","):
        raise ValueError("Source category conflicts with reviewed classification")

payload = {"source": "open_beauty_facts", "source_url": SOURCE_URL, "downloaded_on": datetime.date.today().isoformat(), "export_sha256": hashlib.file_digest(source.open("rb"), "sha256").hexdigest(), "license": "ODbL-1.0", "records": [selected[item["code"]] for item in review]}
(ROOT / "data/beauty-source.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Selected {len(selected)} records from the official export.")
