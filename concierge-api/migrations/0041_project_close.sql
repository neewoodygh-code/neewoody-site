-- Closing a project, step 2 (2027-01-02, owner: "Build step 2, close a project and profit"; plan in
-- docs/projects-and-business-plan.md). ADDITIVE ONLY: two new columns. Only projects with closed_on count in results.
ALTER TABLE projects ADD COLUMN closed_on TEXT NOT NULL DEFAULT '';    -- YYYY-MM-DD, '' = not closed
ALTER TABLE projects ADD COLUMN close_data TEXT NOT NULL DEFAULT '';   -- JSON: final price, labour days and rates, other costs,
                                                                       -- what was already entered, and the quote's plan. Kept on reopening.
