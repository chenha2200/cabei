import unittest
from translation_guard import protect, restore, issues, cache_key, apply_revision, normalize_shouting

class GuardTests(unittest.TestCase):
    def test_glossary(self):
        masked, mapping = protect("Adquisición de Insecticidas y fungicidas")
        result = restore(masked, mapping)
        self.assertIn("殺蟲劑", result)
        self.assertIn("殺菌劑", result)

    def test_numbers_identifiers_urls(self):
        source = "BCIE ARG-2026-2280-34795-B USD 1,234.50 2026-10-05 https://example.com/123"
        masked, mapping = protect(source)
        result = restore(masked, mapping)
        self.assertEqual(result, source.replace("BCIE", "CABEI"))
        token = next(iter(mapping))
        self.assertIsNone(restore(masked.replace(token, ""), mapping))
        self.assertIsNone(restore(masked + token, mapping))

    def test_revisions_do_not_override_changed_source(self):
        revisions = {"1":{"originalTitle":"original","title":"人工修訂"}}
        item = {"process":"1","originalTitle":"changed","title":"新公告"}
        self.assertFalse(apply_revision(item, revisions))
        self.assertEqual(item["title"], "新公告")
        item["originalTitle"] = "original"
        self.assertTrue(apply_revision(item, revisions))
        self.assertEqual(item["title"], "人工修訂")

    def test_revisions_list_for_repeated_process(self):
        revisions = {"068/2026":[
            {"originalTitle":"title A","title":"甲案"},
            {"originalTitle":"title B","title":"乙案"}]}
        item = {"process":"068/2026","originalTitle":"title B","title":"機器譯"}
        self.assertTrue(apply_revision(item, revisions))
        self.assertEqual(item["title"], "乙案")
        item = {"process":"068/2026","originalTitle":"title C","title":"機器譯"}
        self.assertFalse(apply_revision(item, revisions))
        self.assertEqual(item["title"], "機器譯")

    def test_revision_replaces_truncated_summary_title(self):
        revisions = {"1":{"originalTitle":"original","title":"商用標題"}}
        item = {"process":"1","originalTitle":"original","title":"機器譯截斷",
                "summary":"CABEI 公開採購「機器譯截斷殘留尾巴」。內文"}
        self.assertTrue(apply_revision(item, revisions))
        self.assertEqual(item["summary"], "CABEI 公開採購「商用標題」。內文")

    def test_commercial_glossary(self):
        masked, mapping = protect(
            "Contrato Llave en Mano y Suministro de Computadoras en Belize")
        result = restore(masked, mapping)
        self.assertIn("統包工程契約", result)
        self.assertIn("電腦設備供應", result)
        self.assertIn("貝里斯", result)

    def test_all_caps_title_is_not_masked_as_acronyms(self):
        source = ("CONTRATACIÓN DE FIRMA AUDITORA EXTERNA PARA REALIZAR LA "
                  "AUDITORÍA FINANCIERA Y OPERATIVA DEL PROGRAMA MI NUEVA "
                  "ESCUELA FINANCIADO MEDIANTE PRÉSTAMO BCIE 2256 PARA LOS "
                  "AÑOS 2026 Y 2027 – SEGUNDO PROCESO")
        normalized = normalize_shouting(source)
        self.assertIn("Contratación de", normalized)
        self.assertIn("BCIE 2256", normalized)
        masked, mapping = protect(source)
        # Only glossary terms, BCIE and numbers may be masked; ordinary
        # Spanish words must reach the model as prose.
        self.assertIn("financiado mediante", masked)
        self.assertIn("para los años", masked)
        self.assertNotIn("FIRMA", masked)
        restored = restore(masked, mapping)
        self.assertIn("聘任", restored)
        self.assertIn("外部審計公司", restored)
        self.assertIn("財務與營運審計", restored)
        self.assertIn("「Mi Nueva Escuela」計畫", restored)
        self.assertIn("第二次採購程序", restored)

    def test_mixed_case_acronyms_stay_protected(self):
        source = "Contratación de especialistas para la Unidad Gestora del Proyecto (UGP)"
        self.assertEqual(normalize_shouting(source), source)
        masked, mapping = protect(source)
        self.assertIn("UGP", mapping.values())

    def test_garbled_mixed_language_is_flagged(self):
        garbled = ("【待校訂：分段翻譯】訂立合同 DE FIRMA AUDITORA EXTERNA "
                   "PARA REALIZAR LA 審計 FINANCIERA 與 OPERATIVA DEL PROGRAMA")
        self.assertIn("西文未完成翻譯", issues(garbled))
        self.assertFalse(issues("聘任外部審計公司辦理財務與營運審計"))

    def test_quality_and_cache(self):
        self.assertTrue(issues("fungicides"))
        self.assertTrue(issues("ZXQ1QXZ"))
        self.assertFalse(issues("殺菌劑採購"))
        self.assertNotEqual(cache_key("same","es","model"), cache_key("same","en","model"))

unittest.main()
