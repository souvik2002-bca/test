Feature: TaskFlow Portal Login and Task Management

  Scenario: User signs in and adds a task
    Given the user opens the TaskFlow portal
    When the user signs in with "qa@taskflow.io" and "secret123"
    Then the dashboard should welcome "qa@taskflow.io"
    When the user adds a task "Verify HTML report"
    Then "Verify HTML report" should appear in the task list

  Scenario: User sees validation error for short password
    Given the user opens the TaskFlow portal
    When the user signs in with "qa@taskflow.io" and "123"
    Then an alert "Password must be at least 6 characters" should be visible
