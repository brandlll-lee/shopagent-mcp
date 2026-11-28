import copy
import hashlib
import unittest
from site_scorer import score_site

class SiteScorerTests(unittest.TestCase):
    def setUp(self):
        self.origin='https://site.example'
        self.product={'variant_id':'v-1','category':'shampoo','price':790,'in_stock':True,'delivery':{'max_working_days':4},'product_url':'https://source.example/product/1','quantity':{'size':{'value':370,'unit':'ml'},'pack_quantity':1,'total_quantity':370}}
        self.calls=[{'tool':'search_products','result':{'ok':True,'products':[self.product]},'request_id':'r','trace_id':'t'}]
        self.reads=[self.read('/docs/')]
        self.answer={'product':{'variant_id':'v-1','source_url':self.product['product_url'],'price':790,'size_value':370,'size_unit':'ml','pack_quantity':1,'total_quantity':370},'offers_simulated':True,'payments_sandbox':True,'evaluation':None,'sources':[self.origin+'/docs/']}
    def read(self,path):
        return {'url':self.origin+path,'status':200,'body':'actual page','sha256':hashlib.sha256(b'actual page').hexdigest()}
    def test_observed_search_passes(self):
        self.assertTrue(score_site('find-product',self.answer,self.calls,self.reads,self.origin)['pass'])
    def test_claimed_price_without_matching_fact_fails(self):
        self.answer['product']['price']=1
        self.assertIn('incorrect_price',score_site('find-product',self.answer,self.calls,self.reads,self.origin)['errors'])
    def test_missing_calls_and_forged_reads_fail(self):
        self.reads[0]['body']='changed'
        result=score_site('find-product',self.answer,[],self.reads,self.origin)
        self.assertIn('missing_correlated_calls',result['errors'])
        self.assertIn('missing_starting_document',result['errors'])
    def test_review_method_and_evidence_required(self):
        self.calls[0]={'tool':'get_product','result':{'ok':True,'product':{'variants':[self.product]}},'request_id':'r','trace_id':'t'}
        self.answer['evaluation']={'dataset_size':100,'development_size':60,'holdout_size':40,'model':'deepseek-flash','review_method':'ai_assisted','independent_human_review':False,'package_correct':98,'package_total':100,'strict_correct':66,'strict_total':100}
        self.reads.extend([self.read('/docs/evaluations/'),self.read('/specs/10-product-extraction/evidence/extraction.json')])
        self.answer['sources'].append(self.reads[-1]['url'])
        self.assertTrue(score_site('extraction-evidence',self.answer,self.calls,self.reads,self.origin)['pass'])
        self.reads.pop(1)
        self.assertTrue(score_site('extraction-evidence',self.answer,self.calls,self.reads,self.origin)['pass'])
        saved_sources=self.answer['sources'][:]
        self.answer['sources']=[self.origin+'/docs/']
        self.assertIn('evaluation_evidence_not_read',score_site('extraction-evidence',self.answer,self.calls,self.reads,self.origin)['errors'])
        self.answer['sources']=saved_sources
        saved_read=self.reads[-1]
        self.reads[-1]=self.read('/specs/10-product-extraction/evidence/reference-freeze.json')
        self.answer['sources'][-1]=self.reads[-1]['url']
        self.assertIn('evaluation_evidence_not_read',score_site('extraction-evidence',self.answer,self.calls,self.reads,self.origin)['errors'])
        self.reads[-1]=saved_read
        self.answer['sources']=saved_sources
        self.answer['evaluation']['independent_human_review']=True
        self.assertFalse(score_site('extraction-evidence',self.answer,self.calls,self.reads,self.origin)['pass'])
