-- Apply once to the existing schema before using the manual analysis API.
USE mobbing_risk;

CREATE TABLE IF NOT EXISTS manual_risk_assessments (
  assessment_id INT          NOT NULL AUTO_INCREMENT,
  employee_id   INT          NOT NULL,
  period_month  DATE         NOT NULL,
  input_summary JSON         NOT NULL,
  features      JSON         NOT NULL,
  risk_score    DECIMAL(5,2) NULL,
  risk_level    ENUM('low','high') NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (assessment_id),
  INDEX (employee_id, period_month),
  FOREIGN KEY (employee_id) REFERENCES employees (employee_id),
  CHECK (DAYOFMONTH(period_month) = 1),
  CHECK (risk_score BETWEEN 0 AND 100),
  CHECK ((risk_score IS NULL) = (risk_level IS NULL))
);
