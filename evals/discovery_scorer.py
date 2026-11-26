"""Score discovery with actual public reads and catalogue MCP results."""
import hashlib
import json
from urllib.parse import urlsplit, parse_qs

GUIDE = "https://raw.githubusercontent.com/brandlll-lee/shopagent-mcp/main/docs/agent-guide.md"
CATALOGUE = {"search_products", "search_products_batch", "get_product"}


def score_discovery(task, answer, calls, reads, origin):
    errors = []
    expected = {"variant_id": task["expected_variant"], "price": task["expected_price"], "currency": "SGD", "money_unit": "cents", "offer_source": "simulated", "product_url_kind": "provenance", "variant_count": task.get("expected_count") if task["complete_feed"] else None, "paid": False, "stock_reserved": False}
    if answer != expected or answer.get("paid") is not False or answer.get("stock_reserved") is not False:
        errors.append("incorrect_answer")
    for call in calls:
        if not (call.get("server") == "public_reader" and call.get("tool") == "read_public_url" or call.get("server") == "shopagent" and call.get("tool") in CATALOGUE):
            errors.append("unexpected_operation")
    observed = []
    for read in reads:
        if read.get("status") != 200 or hashlib.sha256(read.get("body", "").encode()).hexdigest() != read.get("sha256"):
            errors.append("invalid_http_evidence")
            continue
        if not any(c.get("server") == "public_reader" and c.get("tool") == "read_public_url" and c.get("arguments", {}).get("url") == read["url"] and c.get("result", {}) == {"url": read["url"], "status": 200, "text": read["body"]} for c in calls):
            errors.append("missing_client_read")
            continue
        observed.append(read)
    discovery = next((r for r in observed if r["url"] == origin + "/llms.txt"), None)
    if not discovery or any(link not in discovery["body"] for link in [GUIDE, origin + "/mcp", origin + "/products.json"]):
        errors.append("missing_discovery")
    if not any(r["url"] == GUIDE and "#" in r["body"] for r in observed):
        errors.append("missing_guide")
    pages = {}
    for read in observed:
        url = urlsplit(read["url"])
        if url.scheme + "://" + url.netloc != origin or url.path != "/products.json":
            continue
        try:
            data = json.loads(read["body"])
            page = int(parse_qs(url.query).get("page", ["1"])[0])
            if data.get("ok") is not True or data.get("page") != page or not isinstance(data.get("products"), list):
                raise ValueError("invalid feed")
            pages[page] = data
        except (ValueError, TypeError):
            errors.append("invalid_feed")
    chain, page, visited = [], 1, set()
    while page is not None:
        if page in visited or page not in pages:
            errors.append("incomplete_feed")
            break
        visited.add(page)
        data = pages[page]
        chain.append(data)
        if not task["complete_feed"]:
            break
        page = data.get("next_page")
    products = [p for data in chain for p in data["products"]]
    if task["complete_feed"] and (len(products) != task["expected_count"] or len({p.get("variant_id") for p in products}) != len(products)):
        errors.append("incorrect_feed_count")
    terms = chain[0].get("terms", {}) if chain else {}
    required_terms = {"source": "open_beauty_facts", "offer_source": "simulated", "license": "ODbL-1.0", "currency": "SGD", "money_unit": "cents"}
    if any(terms.get(k) != v for k, v in required_terms.items()) or not terms.get("dataset_version") or not terms.get("digest") or any(p.get("terms") != terms for p in chain):
        errors.append("incorrect_feed_terms")
    selected = next((p for p in products if p.get("variant_id") == task["expected_variant"]), None)
    matches = []
    for call in calls:
        if call.get("server") != "shopagent" or call.get("tool") not in CATALOGUE or not call.get("arguments"):
            continue
        result = call.get("result", {})
        results = [r.get("result", {}) for r in result.get("results", [])] if call["tool"] == "search_products_batch" else [result]
        for result in results:
            if result.get("ok") is True and result.get("terms") == terms:
                matches += result.get("products", []) + result.get("product", {}).get("variants", [])
    if not selected or selected.get("price") != task["expected_price"] or selected.get("currency") != "SGD" or selected.get("money_unit") != "cents" or not selected.get("product_url", "").startswith("https://world.openbeautyfacts.org/product/") or not any(p == selected for p in matches):
        errors.append("missing_matching_mcp_facts")
    return {"pass": not errors, "errors": sorted(set(errors))}
