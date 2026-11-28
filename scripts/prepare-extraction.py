import collections
import csv
import gzip
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
source = pathlib.Path(sys.argv[1])
original = json.loads((ROOT / "data/beauty-source.json").read_text(encoding="utf-8"))
review = json.loads((ROOT / "data/review.json").read_text(encoding="utf-8"))
tags = {r["category_evidence"]: r["category"] for r in review}
fields = ["code", "product_name", "generic_name", "brands_en", "brands_tags", "quantity", "categories_tags", "categories_en", "ingredients_text", "labels_en", "packaging_text", "last_modified_t"]
available = {}
with gzip.open(source, "rt", encoding="utf-8", newline="") as handle:
    for row in csv.DictReader(handle, delimiter="\t"):
        category = next((value for tag, value in tags.items() if tag in (row.get("categories_tags") or "").split(",")), None)
        if category and row.get("product_name") and (row.get("code") or "").isdigit():
            record = {key: row.get(key) or "" for key in fields}
            available[record["code"]] = (category, record)
selected = {}
for record in original["records"]:
    extended = available.get(record["code"], (None, {}))[1]
    selected[record["code"]] = {**{key: "" for key in fields}, **extended, **record}
counts = collections.Counter(next(r["category"] for r in review if r["code"] == code) for code in selected)
ranked = sorted(available.values(), key=lambda item: hashlib.sha256(item[1]["code"].encode()).hexdigest())
while len(selected) < 100:
    category = min(counts, key=lambda name: (counts[name], name))
    match = next(((c, r) for c, r in ranked if c == category and r["code"] not in selected), None)
    if match is None:
        raise ValueError("The source cannot supply the requested category sample")
    _, record = match
    selected[record["code"]] = record
    counts[category] += 1
groups = collections.defaultdict(list)
for record in selected.values():
    family = record["brands_tags"] + ":" + re.sub(r"[\W\d_]+", " ", record["product_name"].lower()).strip()
    groups[family].append(record["code"])
ordered = sorted(groups, key=lambda family: hashlib.sha256(family.encode()).hexdigest())
choices = {0: []}
for family in ordered:
    for count, members in sorted(list(choices.items()), reverse=True):
        size = count + len(groups[family])
        if size <= 60 and size not in choices:
            choices[size] = members + [family]
if 60 not in choices:
    raise ValueError("Family grouping cannot produce a 60-record development split")
development = {code for family in choices[60] for code in groups[family]}
records = [{**r, "split": "development" if r["code"] in development else "holdout"} for r in sorted(selected.values(), key=lambda r: r["code"])]
payload = {
    "source": "open_beauty_facts",
    "source_url": original["source_url"],
    "export_sha256": hashlib.file_digest(source.open("rb"), "sha256").hexdigest(),
    "downloaded_on": original["downloaded_on"],
    "license": "ODbL-1.0",
    "selection": "Retain the 30 existing barcodes. Balance categories from the fixed export in barcode-hash order. Group normalized brand and product names before the 60/40 split.",
    "records": records,
}
(ROOT / "data/extraction-source.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({"records": len(records), "split": dict(collections.Counter(r["split"] for r in records)), "categories": dict(counts), "with_claims": sum(bool(r["labels_en"]) for r in records), "missing_quantity": sum(not r["quantity"] for r in records)}))
