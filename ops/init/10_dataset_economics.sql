BEGIN;
SET LOCAL standard_conforming_strings = on;
LOCK TABLE datasets IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO datasets (name, version, snapshot, domain, domain_key, tags_json, sample_count, description)
SELECT 'mmlu-economics-test-60', 'mmlu-test-60', 'mmlu-economics-test-60-c30699e8', 'business', 'business',
       '{"target":["llm"],"subject":["math","info"],"core":["science_reason","task_exec"],"source":["selfdev"]}',
       60, 'MMLU economics candidates: microeconomics, macroeconomics, econometrics'
WHERE NOT EXISTS (SELECT 1 FROM datasets WHERE snapshot = 'mmlu-economics-test-60-c30699e8');
WITH destination AS (
    SELECT (SELECT id FROM datasets WHERE snapshot = 'mmlu-economics-test-60-c30699e8') AS id
)
INSERT INTO dataset_samples
    (dataset_id, sample_id, domain, prompt, expected_answer, metadata_json, sort_order)
SELECT destination.id, v.sample_id, 'business', v.prompt, v.answer, v.metadata, v.position
FROM destination CROSS JOIN (VALUES
('mmlu-high_school_microeconomics-test-0000', 'Marginal revenue equals marginal cost at the point where
A. total revenue is greater than total cost at its greatest distance
B. total revenue is equal to total cost
C. marginal product is at its highest point
D. total product is at its highest point
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 0, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 0),
('mmlu-high_school_microeconomics-test-0001', 'The price of labor is $2, and the price of capital is $1. The marginal product of labor is 200, and the marginal product of capital is 50. What should the firm do?
A. Increase capital and decrease labor so that the marginal product of capital falls and the marginal product of labor rises.
B. Increase capital and decrease labor so that the marginal product of capital rises and the marginal product of labor falls.
C. Decrease capital and increase labor so that the marginal product of capital rises and the marginal product of labor falls.
D. Decrease capital and increase labor so that the marginal product of capital falls and the marginal product of labor rises.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 1, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 1),
('mmlu-high_school_microeconomics-test-0002', 'At a Nash equilibrium,
A. the supply curve intersects the demand curve
B. neither party has an incentive to deviate from his or her strategy
C. the marginal revenue curve intersects the marginal cost curve
D. the equilibrium is unstable and each party would like to switch strategies
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 2, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 2),
('mmlu-high_school_microeconomics-test-0003', 'You are told that the cross-price elasticity between goods X and Y is +2.0. This means that
A. goods X and Y are normal goods.
B. goods X and Y are inferior goods.
C. goods X and Y are complementary goods.
D. goods X and Y are substitute goods.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 3, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 3),
('mmlu-high_school_microeconomics-test-0004', 'An externality
A. causes the equilibrium price to be artificially high
B. causes the equilibrium price to be artificially low
C. exists when markets cannot reach equilibrium
D. results in an equilibrium that does not maximize the total benefit to society
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 4, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 4),
('mmlu-high_school_microeconomics-test-0005', 'What is one reason why the government discourages collusion between large firms in the same industry?
A. Collusive output levels tend to increase, driving the price above competitive levels.
B. Consumer surplus falls as the price is driven downward.
C. Collusive output levels tend to decrease, driving the price down to competitive levels.
D. Joint profit maximization costs society consumer surplus as the price rises above competitive levels.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 5, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 5),
('mmlu-high_school_microeconomics-test-0006', 'Which of the following illustrates the demand curve facing an oligopolist when rival firms follow a price decrease but not a price increase?
A. Perfectly horizontal demand curve.
B. Highly inelastic demand curve.
C. Highly elastic demand curve.
D. A demand curve consisting of two discontinuous segments.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 6, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 6),
('mmlu-high_school_microeconomics-test-0007', 'Which of the following is not the basis for a wage differential?
A. Higher risk job.
B. Investment in human capital.
C. Increase in production of SUVs.
D. Racial discrimination.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 7, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 7),
('mmlu-high_school_microeconomics-test-0008', 'Patents, control of resources, economies of scale, and exclusive licenses are
A. all requirements for price discrimination
B. required in order for a firm to earn short-run profits
C. all sources of elastic demand
D. all barriers to entry
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 8, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 8),
('mmlu-high_school_microeconomics-test-0009', 'The industry that makes plastic army figures uses a small fraction of the plastic demanded for all purposes. On this basis, we can conclude that the army-figures industry is most likely a(n)
A. increasing-cost industry
B. constant-cost industry
C. decreasing-cost industry
D. profit-making industry
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 9, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 9),
('mmlu-high_school_microeconomics-test-0010', 'Which of the following is most likely an example of production inputs that can be adjusted in the long run, but not in the short run?
A. Amount of wood used to make a desk.
B. Number of pickles put on a sandwich.
C. The size of a McDonald’s kitchen.
D. Number of teacher’s assistants in local high schools.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 10, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 10),
('mmlu-high_school_microeconomics-test-0011', 'The apple market is in equilibrium. Suppose we observe that apple growers are using more pesticides to increase apple production. At the same time, we hear that the price of pears, a substitute for apples, is rising. Which of the following is a reasonable prediction for the new price and quantity of apples?
A. Price rises, but quantity is ambiguous.
B. Price falls, but quantity is ambiguous.
C. Price is ambiguous, but quantity rises.
D. Price is ambiguous, but quantity falls.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 11, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 11),
('mmlu-high_school_microeconomics-test-0012', 'Which of the following is most likely to result in a shift to the right in the demand curve for orange juice?
A. A bumper crop of oranges in Florida
B. A decrease in the price of Tang
C. Expectations of lower future prices for orange juice
D. Expectations of higher future income among juice drinkers
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 12, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 12),
('mmlu-high_school_microeconomics-test-0013', 'Which of the following statements is accurate in regard to a perfectly competitive firm?
A. Demand is downward-sloping.
B. The demand curve lies above the marginal revenue curve.
C. Price is determined by the equilibrium in the entire market.
D. Average revenue differs from price.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 13, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 13),
('mmlu-high_school_microeconomics-test-0014', 'Economists use the term "capital" to mean
A. money.
B. plant and equipment.
C. where the central government is located.
D. the center of the economy.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 14, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 14),
('mmlu-high_school_microeconomics-test-0015', 'Ray and Dorothy can both cook and can both pull weeds in the garden on a Saturday afternoon. For every hour of cooking, Ray can pull 50 weeds and Dorothy can pull 100 weeds. Based on this information,
A. Ray pulls weeds, since he has absolute advantage in cooking.
B. Dorothy pulls weeds, since she has absolute advantage in cooking.
C. Dorothy cooks, since she has comparative advantage in cooking.
D. Ray cooks, since he has comparative advantage in cooking.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 15, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 15),
('mmlu-high_school_microeconomics-test-0016', 'Your aunt runs a small firm from her home making apple pies. She hires some friends to help her. Which of the following situations would most likely increase her demand for labor?
A. The price of apple peelers/corers rises.
B. Your aunt’s friends gossip all day, slowing their dough-making process.
C. There is a sale on ovens.
D. A new study reveals that apples increase your risk of cancer.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 16, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 16),
('mmlu-high_school_microeconomics-test-0017', 'Mrs. Johnson spends her entire daily budget on potato chips, at a price of $1 each, and onion dip at a price of $2 each. At her current consumption bundle, the marginal utility of chips is 12 and the marginal utility of dip is 30. Mrs. Johnson should
A. do nothing; she is consuming her utility maximizing combination of chips and dip.
B. increase her consumption of chips until the marginal utility of chip consumption equals 30.
C. decrease her consumption of chips until the marginal utility of chip consumption equals 30.
D. decrease her consumption of chips and increase her consumption of dip until the marginal utility per dollar is equal for both goods.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 17, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 17),
('mmlu-high_school_microeconomics-test-0018', 'In the absence of intervention, imperfect competition, externalities, public goods, and imperfect information all result in which of the following?
A. Demand curves that should be added vertically
B. Market failure
C. Prices that are too low
D. Quantities of output that are too high
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 18, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 18),
('mmlu-high_school_microeconomics-test-0019', 'Marginal cost (MC) is equal to average variable cost (AVC) and average total cost (ATC) when:
A. marginal cost (MC) intersects AVC and ATC at their maximum points.
B. AVC and ATC intersect MC at its maximum point.
C. MC intersects AVC and ATC at their minimum points.
D. AVC and ATC intersect MC at its minimum point.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_microeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_microeconomics_test.csv", "source_row": 19, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 19),
('mmlu-high_school_macroeconomics-test-0000', 'Suppose that an expansionary fiscal policy leads to a large increase in real output and a small increase in the price level. From this it can be inferred that
A. inflation had already impacted the economy before the fiscal stimulus.
B. the economy initially had some unemployed resources.
C. aggregate supply decreased.
D. aggregate demand is steeply sloped.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 0, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 20),
('mmlu-high_school_macroeconomics-test-0001', 'Which of the following is included in U.S. GDP? I.   The market value of movies made in Africa by U.S. citizens II.   The market value of olive oil made in Italy and sold in the United States. III.   The market value of blue jeans made in the United States and sold in Japan IV.   The market value of wine made in the United States by Canadian citizens
A. II III and IV only
B. I and III only
C. II and IV only
D. III and IV only
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 1, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 21),
('mmlu-high_school_macroeconomics-test-0002', 'When both short-run aggregate supply and aggregate demand increase which of the following can be said for certain?
A. The price level rises but real GDP falls.
B. Both the price level and real GDP rise.
C. The price level rises but the change in real GDP is uncertain.
D. Real GDP rises but the change in the price level is uncertain.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 2, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 22),
('mmlu-high_school_macroeconomics-test-0003', 'Tariffs and quotas
A. result in lower domestic prices.
B. sometimes raise and sometimes lower the amount of the product sold domestically.
C. lower the amount of the product sold domestically.
D. raise the amount of the product sold domestically.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 3, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 23),
('mmlu-high_school_macroeconomics-test-0004', 'A likely cause of falling Treasury bond prices might be
A. expansionary monetary policy.
B. contractionary monetary policy.
C. a depreciating dollar.
D. fiscal policy designed to reduce the budget deficit.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 4, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 24),
('mmlu-high_school_macroeconomics-test-0005', 'Households demand more money as an asset when
A. nominal GDP falls.
B. the nominal interest rate falls.
C. bond prices fall.
D. the supply of money falls.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 5, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 25),
('mmlu-high_school_macroeconomics-test-0006', 'Allocative efficiency
A. means that no inferior products will be produced.
B. implies that the economy''s output is distributed evenly.
C. means that those who work hardest will get more.
D. implies that resources are used to produce the goods and services society desires in just the right amounts.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 6, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 26),
('mmlu-high_school_macroeconomics-test-0007', 'GDP measures
A. production within a nation''s borders.
B. production by a nation''s citizens wherever they may be.
C. income earned by the factors of production plus depreciation and indirect business taxes.
D. (A) and (C)
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 7, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 27),
('mmlu-high_school_macroeconomics-test-0008', 'Every choice results in a foregone best alternative which economists call the
A. accounting cost
B. switching cost
C. inferior cost
D. opportunity cost
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 8, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 28),
('mmlu-high_school_macroeconomics-test-0009', 'When a nation is operating at the natural rate of unemployment
A. there is no cyclical unemployment.
B. the inflation rate is zero.
C. there is no structural unemployment.
D. the nation is experiencing a recession.
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 9, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 29),
('mmlu-high_school_macroeconomics-test-0010', 'If a country has a negative value on its current account then it must
A. pay that amount to its trading partners.
B. have a positive value of equal magnitude on its capital account.
C. depreciate its currency.
D. appreciate its currency.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 10, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 30),
('mmlu-high_school_macroeconomics-test-0011', 'Which of the following transactions would be counted in GDP?
A. The cash you receive from babysitting your neighbor’s kids
B. The sale of illegal drugs
C. The sale of cucumbers to a pickle manufacturer
D. The sale of a pound of tomatoes at a supermarket
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 11, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 31),
('mmlu-high_school_macroeconomics-test-0012', 'If your nominal income rises 4 percent and your real income falls 1 percent by how much did the price level change?
A. 5 percent decrease
B. ¼ percent increase
C. 3 percent increase
D. 5 percent increase
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 12, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 32),
('mmlu-high_school_macroeconomics-test-0013', 'Economy X is an open economy with flexible exchange rates. Economy Y is closed. Ceteris paribus expansionary monetary policy is
A. more effective in X because the policy will increase net exports.
B. more effective in X because the policy will decrease net exports.
C. equally effective in X and Y.
D. less effective in X because the policy will decrease net exports.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 13, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 33),
('mmlu-high_school_macroeconomics-test-0014', 'Equilibrium real GDP is far below full employment and the government lowers household taxes. Which is the likely result?
A. Unemployment falls with little inflation.
B. Unemployment rises with little inflation.
C. Unemployment falls with rampant inflation.
D. Unemployment rises with rampant inflation.
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 14, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 34),
('mmlu-high_school_macroeconomics-test-0015', 'If $1000 is deposited into a checking account and excess reserves increase by $700 the reserve ratio must be:
A. 70%.
B. 30%.
C. 40%.
D. 90%.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 15, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 35),
('mmlu-high_school_macroeconomics-test-0016', 'Automatic or built-in stabilizers
A. prevent inflation.
B. prevent recessions from occurring.
C. prevent inflation and recessions from occurring.
D. are government policies already in place that promote deficit spending during recessions and surplus budgets during expansions.
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 16, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 36),
('mmlu-high_school_macroeconomics-test-0017', 'Suppose consumers expect the price of corn to be lower in the near future while the price of seed corn and fertilizer fall. What will happen to the equilibrium price and the equilibrium quantity?
A. The equilibrium price will rise while the equilibrium quantity is indeterminate.
B. The equilibrium price will fall while the equilibrium quantity is indeterminate.
C. The equilibrium price is indeterminate while the equilibrium quantity will rise.
D. The equilibrium price is indeterminate while the equilibrium quantity will fall.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 17, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 37),
('mmlu-high_school_macroeconomics-test-0018', 'An increase in the demand for money in the economy could result from
A. a recession.
B. a higher price level.
C. higher interest rates.
D. expected future inflation.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 18, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 38),
('mmlu-high_school_macroeconomics-test-0019', 'An increase in the consumer price index is commonly referred to as
A. economic growth.
B. inflation.
C. unemployment.
D. discouraged workers.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "high_school_macroeconomics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "high_school_macroeconomics_test.csv", "source_row": 19, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 39),
('mmlu-econometrics-test-0000', 'Which one of the following is the most appropriate definition of a 99% confidence interval?
A. 99% of the time in repeated samples, the interval would contain the true value of the parameter
B. 99% of the time in repeated samples, the interval would contain the estimated value of the parameter
C. 99% of the time in repeated samples, the null hypothesis will be rejected
D. 99% of the time in repeated samples, the null hypothesis will not be rejected when it was false
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 0, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 40),
('mmlu-econometrics-test-0001', 'What is the main difference between the Dickey Fuller (DF) and Phillips-Perron (PP) approaches to unit root testing?
A. ADF is a single equation approach to unit root testing while PP is a systems approach
B. PP tests reverse the DF null and alternative hypotheses so that there is stationarity under the null hypothesis of the PP test
C. The PP test incorporates an automatic correction for autocorrelated residuals in the test regression
D. PP tests have good power in small samples whereas DF tests do not.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 1, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 41),
('mmlu-econometrics-test-0002', 'If there were a leverage effect in practice, what would be the shape of the news impact curve for as model that accounted for that leverage?
A. It would rise more quickly for negative disturbances than for positive ones of the same magnitude
B. It would be symmetrical about zero
C. It would rise less quickly for negative disturbances than for positive ones of the same magnitude
D. It would be zero for all positive disturbances
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 2, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 42),
('mmlu-econometrics-test-0003', 'Which of the following statements is false concerning the linear probability model?
A. There is nothing in the model to ensure that the estimated probabilities lie between zero and one
B. Even if the probabilities are truncated at zero and one, there will probably be many observations for which the probability is either exactly zero or exactly one
C. The error terms will be heteroscedastic and not normally distributed
D. The model is much harder to estimate than a standard regression model with a continuous dependent variable
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 3, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 43),
('mmlu-econometrics-test-0004', 'Which of the following statements concerning the regression population and sample is FALSE?
A. The population is the total collection of all items of interest
B. The population can be infinite
C. In theory, the sample could be larger than the population
D. A random sample is one where each individual item from the population is equally likely to be drawn.
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 4, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 44),
('mmlu-econometrics-test-0005', 'Which of the following statements is INCORRECT concerning a comparison of the Box-Pierce Q and the Ljung-Box Q* statistics for linear dependence in time series?
A. Asymptotically, the values of the two test statistics will be equal
B. The Q test has better small-sample properties than the Q*
C. The Q test is sometimes over-sized for small samples
D. As the sample size tends towards infinity, both tests will show a tendency to always reject the null hypothesis of zero autocorrelation coefficients.
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 5, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 45),
('mmlu-econometrics-test-0006', 'A parsimonious model is one that
A. Includes too many variables
B. Includes as few variables as possible to explain the data
C. Is a well-specified model
D. Is a mis-specified model
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 6, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 46),
('mmlu-econometrics-test-0007', 'Which of the following is NOT a feature of continuously compounded returns (i.e. log-returns)?
A. They can be interpreted as continuously compounded changes in the prices
B. They can be added over time to give returns for longer time periods
C. They can be added across a portfolio of assets to give portfolio returns
D. They are usually fat-tailed
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 7, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 47),
('mmlu-econometrics-test-0008', 'Which of the following features of financial asset return time-series could be captured using a standard GARCH(1,1) model?

i) Fat tails in the return distribution


ii) Leverage effects


iii) Volatility clustering


iv) Volatility affecting returns
A. (ii) and (iv) only
B. (i) and (iii) only
C. (i), (ii), and (iii) only
D. (i), (ii), (iii), and (iv)
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 8, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 48),
('mmlu-econometrics-test-0009', 'Consider the estimation of a GARCH-M model. If the data employed were a time-series of daily corporate bond percentage returns, which of the following would you expect the value of the GARCH-in-mean parameter estimate to be?
A. Less than -1
B. Between -1 and 0
C. Between 0 and 1
D. Bigger than 1
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 9, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 49),
('mmlu-econometrics-test-0010', 'Under which of the following situations would bootstrapping be preferred to pure simulation?

i) If it is desired that the distributional properties of the data in the experiment

are the same as those of some actual data


ii) If it is desired that the distributional properties of the data in the experiment

are known exactly


iii) If the distributional properties of the actual data are unknown


iv) If the sample of actual data available is very small
A. (ii) and (iv) only
B. (i) and (iii) only
C. (i), (ii), and (iv) only
D. (i), (ii), (iii), and (iv)
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 10, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 50),
('mmlu-econometrics-test-0011', 'Which of the following may be consequences of one or more of the CLRM assumptions being violated?

i) The coefficient estimates are not optimal


ii) The standard error estimates are not optimal


iii) The distributions assumed for the test statistics are inappropriate


iv) Conclusions regarding the strength of relationships between the dependent

and independent variables may be invalid.
A. (ii) and (iv) only
B. (i) and (iii) only
C. (i), (ii), and (iii) only
D. (i), (ii), (iii), and (iv)
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 11, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 51),
('mmlu-econometrics-test-0012', 'Which of the following statements is true concerning forecasting in econometrics?
A. Forecasts can only be made for time-series data
B. Mis-specified models are certain to produce inaccurate forecasts
C. Structural forecasts are simpler to produce than those from time series models
D. In-sample forecasting ability is a poor test of model adequacy
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 12, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 52),
('mmlu-econometrics-test-0013', 'The pacf is necessary for distinguishing between
A. An AR and an MA model
B. An AR and an ARMA model
C. An MA and an ARMA model
D. Different models from within the ARMA family
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 13, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 53),
('mmlu-econometrics-test-0014', 'Negative residual autocorrelation is indicated by which one of the following?
A. A cyclical pattern in the residuals
B. An alternating pattern in the residuals
C. A complete randomness in the residuals
D. Residuals that are all close to zero
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 14, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 54),
('mmlu-econometrics-test-0015', 'Which of the following statements are true concerning a comparison between ARCH(q) and GARCH(1,1) models?

i) The ARCH(q) model is likely to be the more parsimonious


ii) The ARCH(q) model is the more likely to violate non-negativity constraints


iii) The ARCH(q) model can allow for an infinite number of previous lags of squared

returns to affect the current conditional variance


iv) The GARCH(1,1) model will usually be sufficient to capture all of the dependence

in the conditional variance
A. (ii) and (iv) only
B. (i) and (iii) only
C. (i), (ii), and (iii) only
D. (i), (ii), (iii), and (iv)
Return only the answer letter (A, B, C, or D).', 'A', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 15, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 55),
('mmlu-econometrics-test-0016', 'Which of the following statements are true concerning a triangular or recursive system?

i) The parameters can be validly estimated using separate applications of OLS to

each equation


ii) The independent variables may be correlated with the error terms in other

equations


iii) An application of 2SLS would lead to unbiased but inefficient parameter estimates


iv) The independent variables may be correlated with the error terms in the equations

in which they appear as independent variables
A. (ii) and (iv) only
B. (i) and (iii) only
C. (i), (ii), and (iii) only
D. (i), (ii), (iii), and (iv)
Return only the answer letter (A, B, C, or D).', 'C', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 16, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 56),
('mmlu-econometrics-test-0017', 'Which one of the following statements best describes the algebraic representation of the fitted regression line?
A. \hat{y}_t = \hat{\alpha} + \hat{\beta}x_t + \hat{u}_t
B. \hat{y}_t = \hat{\alpha} + \hat{\beta}x_t
C. \hat{y}_t = \hat{\alpha} + \hat{\beta}x_t + u_t
D. y_t = \hat{\alpha} + \hat{\beta}x_t + \hat{u}_t
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 17, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 57),
('mmlu-econometrics-test-0018', 'What are the dimensions of $\hat{u}^t \hat{u}?
A. T x k
B. T x 1
C. k x 1
D. 1 x 1
Return only the answer letter (A, B, C, or D).', 'D', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 18, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 58),
('mmlu-econometrics-test-0019', 'The characteristic roots of the MA process

$y_t = -3u_{t-1} + u_{t-2} + u_t$

are
A. 1 and 2
B. 1 and 0.5
C. 2 and -0.5
D. 1 and -3
Return only the answer letter (A, B, C, or D).', 'B', '{"subject": "econometrics", "source_dataset": {"name": "MMLU", "repository": "https://huggingface.co/datasets/cais/mmlu", "revision": "c30699e8356da336a370243923dbaf21066bb9fe", "split": "test", "license": "MIT", "source_file": "econometrics_test.csv", "source_row": 19, "original_repository": "https://github.com/hendrycks/test"}, "review_status": "upstream_label_pending_local_expert_review", "scorer": "choice_exact_match"}', 59)
) AS v(sample_id, prompt, answer, metadata, position)
ON CONFLICT (dataset_id, sample_id) DO NOTHING;
UPDATE datasets SET
  domain = 'business',
  domain_key = 'business',
  tags_json = '{"target":["llm"],"subject":["math","info"],"core":["science_reason","task_exec"],"source":["selfdev"]}',
  sample_count = (
    SELECT count(*) FROM dataset_samples WHERE dataset_id = datasets.id
  )
WHERE snapshot = 'mmlu-economics-test-60-c30699e8';
COMMIT;
