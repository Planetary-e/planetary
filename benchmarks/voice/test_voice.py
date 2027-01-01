import unittest
from vocabulary import correction, suggest, contextual
from evaluate import distance, words

class Vocabulary(unittest.TestCase):
    def test_scoped_reversible(self):
        item=correction('one','en','Please compare Deep Seek now.','Please compare DeepSeek now','DeepSeek','T1')
        text='Ask Deep Seek about the benchmark'
        self.assertEqual(contextual(text,'one','en',[item]),'Ask DeepSeek about the benchmark')
        self.assertEqual(contextual(text,'one','es',[item]),text)
        self.assertEqual(contextual(text,'two','en',[item]),text)
        self.assertEqual(contextual(text,'one','en',[]),text)
        self.assertEqual(contextual('Ask Deep Seek','one','en',[item]),'Ask Deep Seek')
        self.assertEqual(suggest('Deep Seeker','one','en',[item]),'Deep Seeker')
    def test_conflicts_and_unrelated_edits(self):
        a=correction('demo','en','Try Astra','Try ASTRA','ASTRA','T1')
        b=correction('demo','en','Try Astra','Try Astera','Astera','T2')
        self.assertEqual(suggest('Astra','demo','en',[a,b]),'Astra')
        self.assertEqual(suggest('AstraZeneca','demo','en',[a]),'AstraZeneca')
        self.assertIsNone(correction('demo','en','Never publish Astra','Publish ASTRA','ASTRA','T3'))
        self.assertIsNone(correction('demo','en','Buy 50 shares','Buy Astra shares','Astra','T4'))
    def test_metric(self):
        self.assertEqual(distance(words('Deep Seek'),words('DeepSeek')),2)
        self.assertEqual(distance(words('Qué tal?'),words('que TAL')),0)
        self.assertEqual(distance([],['x']),1)

if __name__=='__main__': unittest.main()
