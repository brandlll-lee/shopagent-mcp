"""Score documentation use against fetched pages and observed business results."""
import hashlib
import json


def score_site(task, answer, calls, reads, origin):
    errors = []
    good_reads = [r for r in reads if r.get('status') == 200 and r.get('sha256') == hashlib.sha256(r.get('body','').encode()).hexdigest()]
    if not any(r['url'] == origin + '/docs/' for r in good_reads):
        errors.append('missing_starting_document')
    products = []
    details = []
    for call in calls:
        result = call.get('result', {})
        if not result.get('ok'):
            continue
        if call['tool'] in {'search_products', 'search_products_batch'}:
            products.extend(result.get('products', []))
            for item in result.get('results', []):
                products.extend(item.get('products', item.get('result', {}).get('products', [])))
        if call['tool'] == 'get_product':
            product = result.get('product', {})
            for variant in product.get('variants', []):
                details.append(variant)
    reported = answer.get('product', {})
    candidates = products if task == 'find-product' else details
    selected = next((p for p in candidates if p.get('variant_id') == reported.get('variant_id')), None)
    if selected is None:
        errors.append('product_not_observed_through_assigned_interface')
    else:
        quantity = selected.get('quantity') or {}
        size = quantity.get('size') or {}
        expected = {'price':selected.get('price'), 'source_url':selected.get('product_url'), 'size_value':size.get('value'), 'size_unit':size.get('unit'), 'pack_quantity':quantity.get('pack_quantity'), 'total_quantity':quantity.get('total_quantity')}
        errors.extend('incorrect_'+field for field,value in expected.items() if reported.get(field) != value)
        if task == 'find-product' and not (selected.get('category') == 'shampoo' and selected.get('in_stock') and selected.get('price',10**9) <= 1500 and selected.get('delivery',{}).get('max_working_days',99)<=4):
            errors.append('shopping_constraint_failed')
    if answer.get('offers_simulated') is not True or answer.get('payments_sandbox') is not True:
        errors.append('incorrect_demo_conditions')
    if task == 'extraction-evidence':
        expected = {'dataset_size':100,'development_size':60,'holdout_size':40,'model':'deepseek-flash','review_method':'ai_assisted','independent_human_review':False,'package_correct':98,'package_total':100,'strict_correct':66,'strict_total':100}
        evaluation=answer.get('evaluation') or {}
        errors.extend('incorrect_'+key for key,value in expected.items() if evaluation.get(key) != value)
        score_sources = {r['url'] for r in good_reads if r['url'].endswith(('/specs/10-product-extraction/status.md', '/specs/10-product-extraction/evidence/extraction.json'))}
        if not score_sources.intersection(answer.get('sources', [])):
            errors.append('evaluation_evidence_not_read')
    read_urls={r['url'] for r in good_reads}
    if not answer.get('sources') or not set(answer['sources']) <= read_urls:
        errors.append('unread_source_citation')
    if not calls or any(not c.get('request_id') or not c.get('trace_id') for c in calls):
        errors.append('missing_correlated_calls')
    return {'pass':not errors,'errors':errors}
