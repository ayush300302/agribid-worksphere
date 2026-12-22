# AgriBid WorkSphere — Database ER Diagram

Full relational schema implemented across PostgreSQL `17` and managed via Alembic (`188c26e1ea33 (head)`).

```mermaid
erDiagram
    ROLES ||--o{ USERS : "assigned_to"
    USERS ||--o{ REFRESH_TOKENS : "owns"
    USERS ||--o{ PASSWORD_RESET_TOKENS : "requests"
    USERS ||--o{ NOTIFICATION_PREFERENCES : "configures"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ GOOGLE_INTEGRATIONS : "connects"

    USERS ||--o{ TEAMS : "manages_or_leads"
    TEAMS ||--o{ TEAM_MEMBERS : "has"
    USERS ||--o{ TEAM_MEMBERS : "joins"
    TEAMS ||--o{ TEAM_PERMISSIONS : "grants"
    USERS ||--o{ TEAM_PERMISSIONS : "holds"

    TEAMS ||--o{ PROJECTS : "owns"
    USERS ||--o{ PROJECTS : "manages"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    USERS ||--o{ PROJECT_MEMBERS : "participates"
    PROJECTS ||--o{ PROJECT_ATTACHMENTS : "stores"

    PROJECTS ||--o{ SPRINTS : "plans"
    PROJECTS ||--o{ TICKETS : "contains"
    SPRINTS ||--o{ TICKETS : "schedules"
    TICKETS ||--o{ TICKETS : "parent_of"
    USERS ||--o{ TICKETS : "reports_assigned_tests"

    TICKETS ||--o{ TICKET_LABELS : "tagged_with"
    LABELS ||--o{ TICKET_LABELS : "applied_to"
    TICKETS ||--o{ TICKET_COMMENTS : "discusses"
    TICKET_COMMENTS ||--o{ TICKET_COMMENTS : "replies_to"
    TICKET_COMMENTS ||--o{ TICKET_COMMENT_MENTIONS : "mentions"
    TICKETS ||--o{ TICKET_ATTACHMENTS : "attaches"
    TICKETS ||--o{ TICKET_STATUS_HISTORY : "logs_status"
    TICKETS ||--o{ TICKET_ASSIGNMENT_HISTORY : "logs_assignee"
    TICKETS ||--o{ TICKET_ACTIVITIES : "audits"
    PROJECTS ||--o{ GITHUB_ACTIVITIES : "links"
    TICKETS ||--o{ GITHUB_ACTIVITIES : "tracks"

    ROLES {
        int id PK
        varchar name UK
        varchar description
    }

    USERS {
        int id PK
        varchar full_name
        varchar email UK
        varchar hashed_password
        int role_id FK
        boolean is_active
        timestamptz created_at
    }

    REFRESH_TOKENS {
        int id PK
        int user_id FK
        varchar token_hash UK
        timestamptz expires_at
        boolean revoked
    }

    PASSWORD_RESET_TOKENS {
        int id PK
        int user_id FK
        varchar token_hash UK
        timestamptz expires_at
        boolean used
    }

    TEAMS {
        int id PK
        varchar name UK
        text description
        int team_lead_id FK
        int project_manager_id FK
        boolean is_archived
        timestamptz created_at
    }

    TEAM_MEMBERS {
        int id PK
        int team_id FK
        int user_id FK
        timestamptz joined_at
        timestamptz left_at
    }

    TEAM_PERMISSIONS {
        int id PK
        int team_id FK
        int user_id FK
        varchar permission
    }

    PROJECTS {
        int id PK
        varchar name
        varchar key UK
        text description
        int project_manager_id FK
        int team_id FK
        date start_date
        date end_date
        varchar status
        varchar visibility
        timestamptz created_at
    }

    PROJECT_MEMBERS {
        int id PK
        int project_id FK
        int user_id FK
        boolean can_create_tickets
        timestamptz joined_at
        timestamptz left_at
    }

    PROJECT_ATTACHMENTS {
        int id PK
        int project_id FK
        int uploaded_by_id FK
        varchar filename
        varchar stored_filename UK
        varchar content_type
        int file_size
        boolean is_deleted
    }

    SPRINTS {
        int id PK
        int project_id FK
        varchar name
        text goal
        date start_date
        date end_date
        varchar status
    }

    TICKETS {
        int id PK
        int project_id FK
        varchar title
        text description
        varchar ticket_type
        varchar status
        varchar priority
        int reporter_id FK
        int assignee_id FK
        int tester_id FK
        int parent_ticket_id FK
        int sprint_id FK
        date start_date
        date due_date
        float estimated_effort
        boolean is_deleted
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    LABELS {
        int id PK
        varchar name UK
        varchar color
    }

    TICKET_LABELS {
        int ticket_id PK_FK
        int label_id PK_FK
    }

    TICKET_COMMENTS {
        int id PK
        int ticket_id FK
        int user_id FK
        int parent_comment_id FK
        text content
        boolean is_edited
        timestamptz created_at
    }

    TICKET_COMMENT_MENTIONS {
        int id PK
        int comment_id FK
        int user_id FK
    }

    TICKET_ATTACHMENTS {
        int id PK
        int ticket_id FK
        int uploaded_by_id FK
        varchar filename
        varchar stored_filename UK
        varchar content_type
        int file_size
        boolean is_deleted
    }

    TICKET_STATUS_HISTORY {
        int id PK
        int ticket_id FK
        int changed_by_id FK
        varchar from_status
        varchar to_status
        timestamptz changed_at
    }

    TICKET_ASSIGNMENT_HISTORY {
        int id PK
        int ticket_id FK
        int assigned_by_id FK
        int from_assignee_id FK
        int to_assignee_id FK
        timestamptz changed_at
    }

    TICKET_ACTIVITIES {
        int id PK
        int ticket_id FK
        int user_id FK
        varchar activity_type
        text description
        jsonb activity_metadata
        timestamptz created_at
    }

    NOTIFICATIONS {
        int id PK
        int user_id FK
        int actor_id FK
        varchar notification_type
        varchar title
        text message
        int project_id FK
        int ticket_id FK
        varchar dedup_key
        boolean is_read
        timestamptz created_at
    }

    NOTIFICATION_PREFERENCES {
        int id PK
        int user_id UK_FK
        boolean notify_assignments
        boolean notify_status_changes
        boolean notify_comments_mentions
        boolean notify_deadlines
        boolean notify_project_updates
    }

    GOOGLE_INTEGRATIONS {
        int id PK
        int user_id UK_FK
        varchar google_email
        text access_token
        text refresh_token
        timestamptz token_expiry
    }

    GITHUB_ACTIVITIES {
        int id PK
        int project_id FK
        int ticket_id FK
        varchar event_type
        varchar repository
        varchar branch
        varchar commit_sha
        int pr_number
        varchar title
        varchar status
        timestamptz created_at
    }
```
