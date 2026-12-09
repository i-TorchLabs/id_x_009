BEGIN;
SET LOCAL standard_conforming_strings = on;
LOCK TABLE datasets IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO datasets (name, version, snapshot, domain, domain_key, tags_json, sample_count, description)
SELECT 'mmlu-accounting-test-20', 'mmlu-test-20', 'mmlu-accounting-test-20-c30699e8', 'business', 'business',
       '{"target":["llm"],"subject":["math","info"],"core":["science_reason","task_exec"],"source":["selfdev"]}',
       20, 'MMLU test candidates: professional accounting; local expert review pending'
WHERE NOT EXISTS (SELECT 1 FROM datasets WHERE snapshot = 'mmlu-accounting-test-20-c30699e8');
WITH destination AS (
    SELECT (SELECT id FROM datasets WHERE snapshot = 'mmlu-accounting-test-20-c30699e8') AS id
)
INSERT INTO dataset_samples
    (dataset_id, sample_id, domain, prompt, expected_answer, metadata_json, sort_order)
SELECT destination.id, v.sample_id, 'business', v.prompt, v.answer, v.metadata, v.position
FROM destination CROSS JOIN (VALUES
('mmlu-professional_accounting-test-0000', 'You bought a limousine for $98,000 and are planning to rent it for weddings, ceremonies and parties at $245 per hour. If you estimate the car will be hired for 2 hours a day on average, with daily costs at about $50, what is the estimated yearly yield on your investment if you work all year round, i.e. every day of the year, including any festivities and weekends?
A. 164%
B. 1.64%
C. 0.45%
D. 183%
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 0, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 0),
('mmlu-professional_accounting-test-0001', 'Arno Co. did not record a credit purchase of merchandise made prior to year end. However the merchandise was correctly included in the year-end physical inventory. What effect did the omission of reporting the purchase of merchandise have on Arno''s balance sheet at year end? Assets Liabilities
A. No effect No effect
B. No effect Understated
C. Understated No effect
D. Understated Understated
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 1, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 1),
('mmlu-professional_accounting-test-0002', 'Which of the following statements about audit sampling risks is correct for a nonissuer?
A. Nonsampling risk arises from the possibility that, when a substantive test is restricted to a sample, conclusions might be different than if the auditor had tested each item in the population.
B. Nonsampling risk can arise because an auditor failed to recognize misstatements.
C. Sampling risk is derived from the uncertainty in applying audit procedures to specific risks.
D. Sampling risk includes the possibility of selecting audit procedures that are not appropriate to achieve the specific objective.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 2, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 2),
('mmlu-professional_accounting-test-0003', 'Which of the following procedures would an auditor generally perform regarding subsequent events?
A. Inspect inventory items that were ordered before the year end but arrived after the year end.
B. Test internal control activities that were previously reported to management as inadequate.
C. Review the client''s cutoff bank statements for several months after the year end.
D. Compare the latest available interim financial statements with the statements being audited.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 3, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 3),
('mmlu-professional_accounting-test-0004', 'The FASB makes changes to the Accounting Standards Codification by issuing
A. Accounting Standards Updates.
B. Emerging Issues Task Force Releases.
C. Statements of Financial Accounting Standards.
D. Staff Technical Bulletins.
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 4, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 4),
('mmlu-professional_accounting-test-0005', 'An investment project costing $500 today will generate profits of $500 in year five and year ten. If the discount rate is 10%, what is the project’s NPV?
A. −$3
B. −$27
C. $3
D. $500
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 5, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 5),
('mmlu-professional_accounting-test-0006', 'On July 1 year 7 Dean Co. issued at a premium bonds with a due date of July 1 year 12. Dean incorrectly used the straight-line method instead of the effective interest method to amortize the premium. How were the following amounts affected by the error at June 30 year 12? Bond carrying Retained amount earnings
A. Overstated Understated
B. Understated Overstated
C. Overstated No effect
D. No effect No effect
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 6, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 6),
('mmlu-professional_accounting-test-0007', 'What is the price of a three-year bond (face value $100), paying 5% coupons, with a yield of 6%?
A. $100
B. $104.29
C. $96.71
D. $97.33
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 7, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 7),
('mmlu-professional_accounting-test-0008', 'A company recently moved to a new building. The old building is being actively marketed for sale, and the company expects to complete the sale in four months. Each of the following statements is correct regarding the old building, except:
A. It will be reclassified as an asset held for sale.
B. It will be classified as a current asset.
C. It will no longer be depreciated.
D. It will be valued at historical cost.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 8, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 8),
('mmlu-professional_accounting-test-0009', 'Carson owned 40% of the outstanding stock of a C corporation. During a tax year, the corporation reported $400,000 in taxable income and distributed a total of $70,000 in cash dividends to its shareholders. Carson accurately reported $28,000 in gross income on Carson’s individual tax return. If the corporation had been an S corporation and the distributions to the owners had been proportionate, how much income would Carson have reported on Carson’s individual return?
A. $28,000
B. $132,000
C. $160,000
D. $188,000
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 9, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 9),
('mmlu-professional_accounting-test-0010', 'An investment will pay out $10 p.a. forever. What is that investment worth if the market discount rate is 5%?
A. $100
B. $2
C. $500
D. $200
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 10, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 10),
('mmlu-professional_accounting-test-0011', 'Smith has an adjusted gross income (AGI) of $120,000 without taking into consideration $40,000 of losses from rental real estate activities. Smith actively participates in the rental real estate activities. What amount of the rental losses may Smith deduct in determining taxable income?
A. $0
B. $15,000
C. $20,000
D. $40,000
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 11, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 11),
('mmlu-professional_accounting-test-0012', 'Which of the following is an element of a CPA firm''s quality control policies and procedures applicable to the firm''s accounting and auditing practice?
A. Engagement performance.
B. Risk analysis.
C. Safeguarding of assets.
D. Information processing.
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 12, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 12),
('mmlu-professional_accounting-test-0013', 'A company predicted that it would manufacture 10,000 units of finished goods during March. The direct labor standards indicated that each unit of finished goods requires 2.4 direct labor hours at a standard wage of $20 per hour, totaling $48.00 per finished good unit. During March, the company actually made 9,000 units of finished goods. Production used 2.5 labor hours per finished unit, and the company actually paid $21 per hour, totaling $52.50 per unit of finished product. What amount is the company''s direct labor rate variance for March?
A. $18,000
B. $22,500
C. $25,000
D. $40,500
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 13, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 13),
('mmlu-professional_accounting-test-0014', 'The full-employment gross domestic product is $1.3 trillion, and the actual gross domestic product is $1.2 trillion. The marginal propensity to consume is 0.8. When inflation is ignored, what increase in government expenditures is necessary to produce full employment?
A. $100 billion
B. $80 billion
C. $20 billion
D. $10 billion
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 14, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 14),
('mmlu-professional_accounting-test-0015', 'Which of the following types of audit evidence provides the least assurance of reliability?
A. Receivable confirmations received from the client’s customers.
B. Prenumbered receiving reports completed by the client’s employees.
C. Prior months’ bank statements obtained from the client.
D. Municipal property tax bills prepared in the client’s name.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 15, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 15),
('mmlu-professional_accounting-test-0016', 'During year 2 Pipp Co. incurred the following costs to develop and produce a routine low-risk computer software product: Completion of detailed program design $10000 Costs incurred for coding and testing to establish technological feasibility $15000 Other coding and testing costs incurred after establishment of technological feasibility $44000 In Pipp''s December 31 year 2 balance sheet what amount should be capitalized as software cost?
A. $10,000
B. $25,000
C. $44,000
D. 59000
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 16, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 16),
('mmlu-professional_accounting-test-0017', 'During an engagement to compile the financial statements of a nonissuer an accountant becomes aware that management had stated land at appraised value and that if GAAP had been followed both the land account and stockholders'' equity would have been decreased by $1 million a material amount. The accountant decides to modify the standard compilation report because management will not revise the financial statements. Under these circumstances the accountant should
A. Issue either an adverse opinion or a qualified opinion depending on materiality because of the departure from GAAP.
B. Add a separate paragraph to the accountant''s report that restricts the distribution of the financial statements to ‚Äúinternal use only.‚Äù
C. Add a separate paragraph to the accountant''s report that discloses the departure from GAAP and its effects on the financial statements.
D. Add a separate paragraph to the accountant''s report that explains the underlying purpose of recording assets at historical cost.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 17, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 17),
('mmlu-professional_accounting-test-0018', 'Under the Sales Article of the UCC, which of the following circumstances best describes how the implied warranty of fitness for a particular purpose arises in a sale of goods transaction?
A. The buyer is purchasing the goods for a particular purpose and is relying on the seller’s skill or judgment to select suitable goods.
B. The buyer is purchasing the goods for a particular purpose and the seller is a merchant in such goods.
C. The seller knows the particular purpose for which the buyer will use the goods and knows the buyer is relying on the seller’s skill or judgment to select suitable goods.
D. The seller knows the particular purpose for which the buyer will use the goods and the seller is a merchant in such goods.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 18, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 18),
('mmlu-professional_accounting-test-0019', 'Before accepting an audit engagement a CPA should evaluate whether conditions exist that raise questions as to the integrity of management. Which of the following conditions most likely would raise such questions?
A. There are significant differences between the entity''s forecasted financial statements and the financial statements to be audited.
B. The CPA will not be permitted to have access to sensitive information regarding the salaries of senior management.
C. There have been substantial inventory write-offs just before the year end in each of the past four years.
D. The CPA becomes aware of the existence of related party transactions while reading the draft financial statements.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "professional_accounting", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "professional_accounting_test.csv", "source_row": 19, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 19)
) AS v(sample_id, prompt, answer, metadata, position)
ON CONFLICT (dataset_id, sample_id) DO NOTHING;
UPDATE datasets SET
  domain = 'business',
  domain_key = 'business',
  tags_json = '{"target":["llm"],"subject":["math","info"],"core":["science_reason","task_exec"],"source":["selfdev"]}',
  sample_count = (
    SELECT count(*) FROM dataset_samples WHERE dataset_id = datasets.id
  )
WHERE snapshot = 'mmlu-accounting-test-20-c30699e8';
COMMIT;
