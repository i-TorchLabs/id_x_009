import unittest

from x_models.id_x_009.src.services.dataset_taxonomy import (
    matches_tag_filter,
    normalize_domain_key,
    resolve_tags,
    tags_from_json,
    tags_to_json,
)


class DatasetTaxonomyTests(unittest.TestCase):
    def test_normalize_domain_key_from_label(self):
        self.assertEqual(normalize_domain_key(domain="客观知识与推理"), "reasoning")
        self.assertEqual(normalize_domain_key(domain_key="multimodal"), "multimodal")

    def test_resolve_tags_for_business(self):
        tags = resolve_tags(domain="业务专项", domain_key="business", name="other-biz")
        self.assertIn("llm", tags["target"])
        self.assertIn("opensource", tags["source"])
        self.assertIn("science_reason", tags["core"])

    def test_resolve_tags_selfdev_overrides(self):
        for name in (
            "finqa-test-100",
            "mmlu-accounting-test-20",
            "mmlu-economics-test-60",
        ):
            tags = resolve_tags(domain_key="business", name=name)
            self.assertEqual(tags["source"], ["selfdev"], msg=name)

    def test_business_suite_subject_filters(self):
        for subject in ("finance", "economics", "accounting", "marketing", "management"):
            tags = resolve_tags(name=f"business-suite-{subject}-100")
            self.assertEqual(tags["subject"], [subject])
            self.assertTrue(matches_tag_filter(tags, subject=[subject], source=["opensource"]))

    def test_reviewed_release_uses_upstream_source(self):
        tags = resolve_tags(name="finqa-reviewed-test-100", tags={"source": ["selfdev"]})
        self.assertEqual(tags["source"], ["opensource"])

    def test_matches_tag_filter_and_or(self):
        tags = resolve_tags(domain_key="multimodal")
        self.assertTrue(matches_tag_filter(tags, target=["multimodal"]))
        self.assertFalse(matches_tag_filter(tags, target=["llm"]))
        self.assertTrue(matches_tag_filter(tags, subject=["info"], source=["opensource"]))
        self.assertFalse(matches_tag_filter(tags, subject=["math"], source=["opensource"]))

    def test_tags_json_roundtrip(self):
        tags = resolve_tags(domain_key="alignment")
        raw = tags_to_json(tags)
        back = tags_from_json(raw)
        self.assertEqual(back["core"], ["safety"])


if __name__ == "__main__":
    unittest.main()
