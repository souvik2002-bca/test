Feature: Sample Login Page

  Scenario: User submits valid email
    Given the user opens the sample login page
    When the user enters "qa@example.com" into the email field
    And clicks the login button
    Then the status message should show "Welcome, qa@example.com"

  Scenario: User submits empty email
    Given the user opens the sample login page
    When the user clicks the login button
    Then the status message should show "Email is required"
