# AgriBid WorkSphere API — API Contract

> **Version:** `1.0.0` | **OpenAPI:** `3.1.0` | **Paths:** `74` | **Schemas:** `84` | **Machine-Readable Spec:** [`docs/openapi.json`](./openapi.json)

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:8000` (all domain routes prefixed with `/api/v1`)
- **Interactive Docs:** Swagger UI at `/docs`, ReDoc at `/redoc`, OpenAPI JSON at `/openapi.json`
- **CORS:** Configured for `http://localhost:3000` with `allow_credentials=True`
- **Authentication:** HttpOnly JWT cookies (`access_token` 5 min, `refresh_token` 7 days via `/api/v1/auth/login` and `/api/v1/auth/refresh`)
- **Authorization (RBAC):** 4 roles (`Admin`, `Project Manager`, `Developer`, `Tester`) plus project-level `can_create_tickets` and team-lead checks
- **Error Envelope:** FastAPI standard `{"detail": ...}` (`422` validation errors return [`HTTPValidationError`](#schema-httpvalidationerror))
- **Real-Time Stream:** `GET /api/v1/notifications/stream` emits Server-Sent Events (`text/event-stream`, `event: notification`) backed by SQLAlchemy `after_commit` publishing

## 2. Endpoint Groups

| Tag / Domain | Endpoints |
| :--- | :---: |
| [Authentication](#authentication) | 9 |
| [User Management](#user-management) | 5 |
| [Team Management](#team-management) | 14 |
| [Project Management](#project-management) | 11 |
| [Project Attachments](#project-attachments) | 5 |
| [Tickets](#tickets) | 10 |
| [Ticket Comments](#ticket-comments) | 4 |
| [Ticket Attachments](#ticket-attachments) | 5 |
| [Notifications](#notifications) | 7 |
| [Sprint Management](#sprint-management) | 10 |
| [Dashboards](#dashboards) | 1 |
| [Global Search](#global-search) | 1 |
| [Reports](#reports) | 2 |
| [Google Calendar](#google-calendar) | 6 |
| [GitHub Activity](#github-activity) | 3 |
| [General](#general) | 2 |

---

## 3. Endpoint Contracts

### Authentication

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register | — | `application/json`: [`UserRegister`](#schema-userregister) | **201**: `application/json`: [`UserResponse`](#schema-userresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/auth/login` | Login | — | `application/json`: [`UserLogin`](#schema-userlogin) | **200**: `application/json`: [`TokenResponse`](#schema-tokenresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/auth/refresh` | Refresh | — | — | **200**: `application/json`: [`TokenResponse`](#schema-tokenresponse) |
| `GET` | `/api/v1/auth/me` | Get Me | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`UserResponse`](#schema-userresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/auth/me` | Update Current User Profile | `access_token` (cookie: `string` (nullable)) | `application/json`: [`ProfileUpdateRequest`](#schema-profileupdaterequest) | **200**: `application/json`: [`UserResponse`](#schema-userresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/auth/logout` | Logout | — | — | **200**: `application/json`: [`TokenResponse`](#schema-tokenresponse) |
| `POST` | `/api/v1/auth/change-password` | Change Current User Password | `access_token` (cookie: `string` (nullable)) | `application/json`: [`ChangePasswordRequest`](#schema-changepasswordrequest) | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/auth/forgot-password` | Forgot Password | — | `application/json`: [`ForgotPasswordRequest`](#schema-forgotpasswordrequest) | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/auth/reset-password` | Confirm Reset Password | — | `application/json`: [`ResetPasswordRequest`](#schema-resetpasswordrequest) | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### User Management

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/` | Get Users | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`UserResponse`](#schema-userresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/users/` | Create New User | `access_token` (cookie: `string` (nullable)) | `application/json`: [`UserCreate`](#schema-usercreate) | **201**: `application/json`: [`UserResponse`](#schema-userresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/users/project-managers` | Get Active Project Managers | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`UserResponse`](#schema-userresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/users/{user_id}/status` | Change User Status | `user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`UserStatusUpdate`](#schema-userstatusupdate) | **200**: `application/json`: [`UserResponse`](#schema-userresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/users/{user_id}/role` | Change User Role | `user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`UserRoleUpdate`](#schema-userroleupdate) | **200**: `application/json`: [`UserResponse`](#schema-userresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Team Management

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/teams/{team_id}/permissions` | Grant Permission | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TeamPermissionCreate`](#schema-teampermissioncreate) | **201**: `application/json`: [`TeamPermissionResponse`](#schema-teampermissionresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/teams/{team_id}/permissions` | List Permissions | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`TeamPermissionResponse`](#schema-teampermissionresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/teams/{team_id}/permissions/{user_id}` | Change Permission | `team_id`* (path: `integer`)<br>`user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TeamPermissionUpdate`](#schema-teampermissionupdate) | **200**: `application/json`: [`TeamPermissionResponse`](#schema-teampermissionresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/teams/{team_id}/permissions/{user_id}` | Remove Permission | `team_id`* (path: `integer`)<br>`user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/teams/` | Create New Team | `access_token` (cookie: `string` (nullable)) | `application/json`: [`TeamCreate`](#schema-teamcreate) | **201**: `application/json`: [`TeamResponse`](#schema-teamresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/teams/` | Get Teams | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`TeamResponse`](#schema-teamresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/teams/{team_id}/my-permission` | Get My Team Permission | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/teams/{team_id}/eligible-members` | Get Eligible Team Members | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`UserResponse`](#schema-userresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/teams/{team_id}/members` | Add Member To Team | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TeamMemberCreate`](#schema-teammembercreate) | **201**: `application/json`: [`TeamMemberResponse`](#schema-teammemberresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/teams/{team_id}/members` | Get Members | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`TeamMemberResponse`](#schema-teammemberresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/teams/{team_id}/members/{user_id}` | Remove Member From Team | `team_id`* (path: `integer`)<br>`user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TeamMemberRemovalResponse`](#schema-teammemberremovalresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/teams/{team_id}/lead` | Update Team Lead | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TeamLeadUpdate`](#schema-teamleadupdate) | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/teams/{team_id}/archive` | Archive Team Endpoint | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/teams/{team_id}` | Edit Team | `team_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TeamUpdate`](#schema-teamupdate) | **200**: `application/json`: [`TeamResponse`](#schema-teamresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Project Management

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/projects/` | Create New Project | `access_token` (cookie: `string` (nullable)) | `application/json`: [`ProjectCreate`](#schema-projectcreate) | **201**: `application/json`: [`ProjectResponse`](#schema-projectresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/projects/` | Get Projects | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`ProjectResponse`](#schema-projectresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/projects/{project_id}/overview` | Get Project Overview Endpoint | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`ProjectOverviewResponse`](#schema-projectoverviewresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/projects/{project_id}` | Get Project | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`ProjectResponse`](#schema-projectresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/projects/{project_id}` | Edit Project | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`ProjectUpdate`](#schema-projectupdate) | **200**: `application/json`: [`ProjectResponse`](#schema-projectresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/projects/{project_id}/archive` | Archive Project Endpoint | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`ProjectResponse`](#schema-projectresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/projects/{project_id}/restore` | Restore Project Endpoint | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`ProjectResponse`](#schema-projectresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/projects/{project_id}/members` | Add Member To Project | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`ProjectMemberCreate`](#schema-projectmembercreate) | **201**: `application/json`: [`ProjectMemberResponse`](#schema-projectmemberresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/projects/{project_id}/members` | Get Members | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`ProjectMemberResponse`](#schema-projectmemberresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/projects/{project_id}/members/{user_id}` | Update Member Permission | `project_id`* (path: `integer`)<br>`user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`ProjectMemberPermissionUpdate`](#schema-projectmemberpermissionupdate) | **200**: `application/json`: [`ProjectMemberResponse`](#schema-projectmemberresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/projects/{project_id}/members/{user_id}` | Remove Member From Project | `project_id`* (path: `integer`)<br>`user_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`ProjectMemberRemovalResponse`](#schema-projectmemberremovalresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Project Attachments

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/projects/{project_id}/attachments/` | Upload Project Attachment | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `multipart/form-data`: [`Body_upload_project_attachment_api_v1_projects__project_id__attachments__post`](#schema-body_upload_project_attachment_api_v1_projects__project_id__attachments__post) | **201**: `application/json`: [`ProjectAttachmentResponse`](#schema-projectattachmentresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/projects/{project_id}/attachments/` | List Project Attachments | `project_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`ProjectAttachmentResponse`](#schema-projectattachmentresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/project-attachments/{attachment_id}/download` | Download Project Attachment | `attachment_id`* (path: `integer`)<br>`inline` (query: `boolean`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/project-attachments/{attachment_id}/preview` | Preview Project Attachment | `attachment_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/project-attachments/{attachment_id}` | Remove Project Attachment | `attachment_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **204**: Successful Response<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Tickets

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tickets/labels/` | List Labels Endpoint | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`LabelResponse`](#schema-labelresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/tickets/` | Create Ticket Endpoint | `access_token` (cookie: `string` (nullable)) | `application/json`: [`TicketCreate`](#schema-ticketcreate) | **201**: `application/json`: [`TicketResponse`](#schema-ticketresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/` | Get Tickets Endpoint | `project_id` (query: `integer` (nullable))<br>`search` (query: `string` (nullable))<br>`status` (query: array&lt;`string` (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`)&gt; (nullable))<br>`priority` (query: array&lt;`string` (`Low`, `Medium`, `High`, `Critical`)&gt; (nullable))<br>`ticket_type` (query: array&lt;`string` (`Epic`, `Story`, `Task`, `Subtask`, `Bug`, `Improvement`, `Technical Debt`)&gt; (nullable))<br>`assignee_id` (query: `integer` (nullable))<br>`unassigned` (query: `boolean` (nullable))<br>`reporter_id` (query: `integer` (nullable))<br>`tester_id` (query: `integer` (nullable))<br>`team_id` (query: `integer` (nullable))<br>`sprint_id` (query: `integer` (nullable))<br>`backlog_only` (query: `boolean` (nullable))<br>`labels` (query: array&lt;`string`&gt; (nullable))<br>`due_date_from` (query: `string` (date) (nullable))<br>`due_date_to` (query: `string` (date) (nullable))<br>`created_from` (query: `string` (date) (nullable))<br>`created_to` (query: `string` (date) (nullable))<br>`overdue` (query: `boolean` (nullable))<br>`include_deleted` (query: `boolean`)<br>`sort_by` (query: `string` (`created_at`, `updated_at`, `due_date`, `priority`))<br>`sort_order` (query: `string` (`asc`, `desc`))<br>`page` (query: `integer`)<br>`page_size` (query: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketListResponse`](#schema-ticketlistresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/{ticket_id}/history/` | Get Ticket Status History Endpoint | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketStatusHistoryListResponse`](#schema-ticketstatushistorylistresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/{ticket_id}/assignment-history/` | Get Ticket Assignment History Endpoint | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketAssignmentHistoryListResponse`](#schema-ticketassignmenthistorylistresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/{ticket_id}/activities/` | Get Ticket Activities Endpoint | `ticket_id`* (path: `integer`)<br>`page` (query: `integer`)<br>`page_size` (query: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketActivityListResponse`](#schema-ticketactivitylistresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/{ticket_id}` | Get Ticket Endpoint | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketResponse`](#schema-ticketresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/tickets/{ticket_id}` | Update Ticket Endpoint | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TicketUpdate`](#schema-ticketupdate) | **200**: `application/json`: [`TicketResponse`](#schema-ticketresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/tickets/{ticket_id}` | Delete Ticket Endpoint | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketDeleteResponse`](#schema-ticketdeleteresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/tickets/{ticket_id}/restore` | Restore Ticket Endpoint | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`TicketResponse`](#schema-ticketresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Ticket Comments

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/tickets/{ticket_id}/comments/` | Create Comment | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TicketCommentCreate`](#schema-ticketcommentcreate) | **201**: `application/json`: [`TicketCommentResponse`](#schema-ticketcommentresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/{ticket_id}/comments/` | List Comments | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`TicketCommentResponse`](#schema-ticketcommentresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/ticket-comments/{comment_id}` | Update Comment | `comment_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`TicketCommentUpdate`](#schema-ticketcommentupdate) | **200**: `application/json`: [`TicketCommentResponse`](#schema-ticketcommentresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/ticket-comments/{comment_id}` | Remove Comment | `comment_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **204**: Successful Response<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Ticket Attachments

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/tickets/{ticket_id}/attachments/` | Upload Attachment | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `multipart/form-data`: [`Body_upload_attachment_api_v1_tickets__ticket_id__attachments__post`](#schema-body_upload_attachment_api_v1_tickets__ticket_id__attachments__post) | **201**: `application/json`: [`TicketAttachmentResponse`](#schema-ticketattachmentresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/tickets/{ticket_id}/attachments/` | List Attachments | `ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`TicketAttachmentResponse`](#schema-ticketattachmentresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/ticket-attachments/{attachment_id}/download` | Download Attachment | `attachment_id`* (path: `integer`)<br>`inline` (query: `boolean`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/ticket-attachments/{attachment_id}/preview` | Preview Attachment | `attachment_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/ticket-attachments/{attachment_id}` | Remove Attachment | `attachment_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **204**: Successful Response<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Notifications

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications/` | Get My Notifications | `unread_only` (query: `boolean`)<br>`page` (query: `integer`)<br>`page_size` (query: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`NotificationListResponse`](#schema-notificationlistresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/notifications/stream` | Stream My Notifications | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/notifications/read-all` | Read All Notifications | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/notifications/preferences` | Get My Notification Preferences | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`NotificationPreferenceResponse`](#schema-notificationpreferenceresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/notifications/preferences` | Update My Notification Preferences | `access_token` (cookie: `string` (nullable)) | `application/json`: [`NotificationPreferenceUpdate`](#schema-notificationpreferenceupdate) | **200**: `application/json`: [`NotificationPreferenceResponse`](#schema-notificationpreferenceresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/notifications/reminders/run` | Run Deadline Reminders | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`DeadlineReminderRunResponse`](#schema-deadlinereminderrunresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/notifications/{notification_id}/read` | Read Single Notification | `notification_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`NotificationResponse`](#schema-notificationresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Sprint Management

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/sprints/` | Get Sprints Endpoint | `project_id` (query: `integer` (nullable))<br>`status` (query: `string` (`Planning`, `Active`, `Completed`) (nullable))<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: array&lt;[`SprintResponse`](#schema-sprintresponse)&gt;<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/sprints/` | Create Sprint Endpoint | `access_token` (cookie: `string` (nullable)) | `application/json`: [`SprintCreate`](#schema-sprintcreate) | **201**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/sprints/{sprint_id}` | Get Sprint Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `PATCH` | `/api/v1/sprints/{sprint_id}` | Update Sprint Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`SprintUpdate`](#schema-sprintupdate) | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/sprints/{sprint_id}` | Delete Sprint Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/sprints/{sprint_id}/start` | Start Sprint Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/sprints/{sprint_id}/complete` | Complete Sprint Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`SprintCompleteRequest`](#schema-sprintcompleterequest) | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/sprints/{sprint_id}/tickets` | Add Sprint Tickets Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`SprintTicketMembershipRequest`](#schema-sprintticketmembershiprequest) | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/sprints/{sprint_id}/tickets/remove` | Remove Sprint Tickets Endpoint | `sprint_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | `application/json`: [`SprintTicketMembershipRequest`](#schema-sprintticketmembershiprequest) | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/sprints/{sprint_id}/tickets/{ticket_id}` | Remove Single Sprint Ticket Endpoint | `sprint_id`* (path: `integer`)<br>`ticket_id`* (path: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`SprintResponse`](#schema-sprintresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Dashboards

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/summary` | Get Role Dashboard Summary | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`DashboardSummaryResponse`](#schema-dashboardsummaryresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Global Search

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/search/` | Global Search Endpoint | `q`* (query: `string`)<br>`limit` (query: `integer`)<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`GlobalSearchResponse`](#schema-globalsearchresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Reports

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/reports/overview` | Reports Overview | `project_id` (query: `integer` (nullable))<br>`start_date` (query: `string` (date) (nullable))<br>`end_date` (query: `string` (date) (nullable))<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`ReportsOverviewResponse`](#schema-reportsoverviewresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/reports/export` | Reports Export Csv | `project_id` (query: `integer` (nullable))<br>`start_date` (query: `string` (date) (nullable))<br>`end_date` (query: `string` (date) (nullable))<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### Google Calendar

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/integrations/google/connect` | Google Connect | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/integrations/google/callback` | Google Callback | `code`* (query: `string`)<br>`state`* (query: `string`) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/integrations/google/status` | Google Status | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `DELETE` | `/api/v1/integrations/google/disconnect` | Google Disconnect | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/integrations/google/events` | Google Events | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/integrations/google/sync` | Google Sync | `access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### GitHub Activity

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/webhooks/github` | Receive Github Webhook | `x-github-event` (header: `string`)<br>`x-hub-signature-256` (header: `string` (nullable)) | — | **200**: `application/json`: any<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `GET` | `/api/v1/github/activity` | Get Github Activity | `project_id` (query: `integer` (nullable))<br>`ticket_id` (query: `integer` (nullable))<br>`event_type` (query: `string` (nullable))<br>`search` (query: `string` (nullable))<br>`access_token` (cookie: `string` (nullable)) | — | **200**: `application/json`: [`GitHubActivityListResponse`](#schema-githubactivitylistresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |
| `POST` | `/api/v1/github/simulate` | Simulate Github Activity | `access_token` (cookie: `string` (nullable)) | `application/json`: [`GitHubSimulateRequest`](#schema-githubsimulaterequest) | **200**: `application/json`: [`GitHubActivityResponse`](#schema-githubactivityresponse)<br>**422**: `application/json`: [`HTTPValidationError`](#schema-httpvalidationerror) |

### General

| Method | Path | Summary | Parameters | Request Body | Responses |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | Root | — | — | **200**: `application/json`: any |
| `GET` | `/api/v1/health` | Health Check | — | — | **200**: `application/json`: any |

---

## 4. Request & Response Schemas

All `84` Pydantic schemas exported from FastAPI `components.schemas`:

### Schema: `AssigneeWorkloadItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |
| `full_name` | `string` | Yes | — |
| `role_name` | `string` | Yes | — |
| `open_tickets` | `integer` | Yes | — |
| `in_progress_tickets` | `integer` | Yes | — |
| `completed_tickets` | `integer` | Yes | — |
| `overdue_tickets` | `integer` | Yes | — |

### Schema: `Body_upload_attachment_api_v1_tickets__ticket_id__attachments__post`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `file` | `string` | Yes | — |

### Schema: `Body_upload_project_attachment_api_v1_projects__project_id__attachments__post`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `file` | `string` | Yes | — |

### Schema: `ChangePasswordRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `current_password` | `string` | Yes | — |
| `new_password` | `string` | Yes | — |

### Schema: `CountBucket`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `label` | `string` | Yes | — |
| `count` | `integer` | Yes | — |

### Schema: `DashboardActivityItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `ticket_key` | `string` | Yes | — |
| `user_name` | `string` (nullable) | No | — |
| `activity_type` | `string` | Yes | — |
| `description` | `string` | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `DashboardProjectSummary`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `key` | `string` | Yes | — |
| `name` | `string` | Yes | — |
| `status` | `string` | Yes | — |
| `total_tickets` | `integer` | Yes | — |
| `completed_tickets` | `integer` | Yes | — |
| `overdue_tickets` | `integer` | Yes | — |
| `completion_percentage` | `number` | Yes | — |

### Schema: `DashboardSummaryResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `role` | `string` | Yes | — |
| `metrics` | `object` | Yes | — |
| `projects` | array&lt;[`DashboardProjectSummary`](#schema-dashboardprojectsummary)&gt; | Yes | — |
| `work_queue` | array&lt;[`DashboardTicketItem`](#schema-dashboardticketitem)&gt; | Yes | — |
| `upcoming_deadlines` | array&lt;[`DashboardTicketItem`](#schema-dashboardticketitem)&gt; | Yes | — |
| `recent_activities` | array&lt;[`DashboardActivityItem`](#schema-dashboardactivityitem)&gt; | Yes | — |
| `team_distribution` | array&lt;[`TeamDistributionItem`](#schema-teamdistributionitem)&gt; | Yes | — |
| `team_workload` | array&lt;[`WorkloadItem`](#schema-workloaditem)&gt; | Yes | — |

### Schema: `DashboardTicketItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_key` | `string` | Yes | — |
| `title` | `string` | Yes | — |
| `ticket_type` | `string` | Yes | — |
| `status` | `string` | Yes | — |
| `priority` | `string` | Yes | — |
| `due_date` | `string` (date) (nullable) | Yes | — |
| `project_id` | `integer` | Yes | — |
| `project_key` | `string` | Yes | — |
| `assignee_name` | `string` (nullable) | No | — |
| `tester_name` | `string` (nullable) | No | — |

### Schema: `DeadlineReminderRunResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `due_soon_created` | `integer` | Yes | — |
| `overdue_created` | `integer` | Yes | — |

### Schema: `ForgotPasswordRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `email` | `string` (email) | Yes | — |

### Schema: `GitHubActivityListResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `items` | array&lt;[`GitHubActivityResponse`](#schema-githubactivityresponse)&gt; | Yes | — |
| `summary` | [`GitHubActivitySummary`](#schema-githubactivitysummary) | Yes | — |

### Schema: `GitHubActivityResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `project_id` | `integer` (nullable) | Yes | — |
| `project_key` | `string` (nullable) | No | — |
| `ticket_id` | `integer` (nullable) | Yes | — |
| `ticket_key` | `string` (nullable) | No | — |
| `event_type` | `string` | Yes | — |
| `repository` | `string` | Yes | — |
| `branch` | `string` (nullable) | Yes | — |
| `commit_sha` | `string` (nullable) | Yes | — |
| `pr_number` | `integer` (nullable) | Yes | — |
| `title` | `string` | Yes | — |
| `author_name` | `string` | Yes | — |
| `html_url` | `string` (nullable) | Yes | — |
| `status` | `string` | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `GitHubActivitySummary`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `total_events` | `integer` | Yes | — |
| `pushes` | `integer` | Yes | — |
| `open_prs` | `integer` | Yes | — |
| `merged_prs` | `integer` | Yes | — |
| `linked_tickets` | `integer` | Yes | — |

### Schema: `GitHubSimulateRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `event_type` | `string` (`push`, `pull_request`) | No | default: `push` |
| `repository` | `string` | No | default: `ayush300302/agribid-worksphere` |
| `branch` | `string` | No | default: `feat/sprint-4` |
| `title` | `string` | Yes | — |
| `author_name` | `string` (nullable) | No | — |
| `pr_number` | `integer` (nullable) | No | — |
| `status` | `string` (`pushed`, `opened`, `merged`, `closed`) | No | default: `pushed` |

### Schema: `GlobalSearchResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `query` | `string` | Yes | — |
| `tickets` | array&lt;[`SearchTicketItem`](#schema-searchticketitem)&gt; | Yes | — |
| `projects` | array&lt;[`SearchProjectItem`](#schema-searchprojectitem)&gt; | Yes | — |
| `teams` | array&lt;[`SearchTeamItem`](#schema-searchteamitem)&gt; | Yes | — |
| `users` | array&lt;[`SearchUserItem`](#schema-searchuseritem)&gt; | Yes | — |

### Schema: `HTTPValidationError`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `detail` | array&lt;[`ValidationError`](#schema-validationerror)&gt; | No | — |

### Schema: `LabelResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `name` | `string` | Yes | — |
| `color` | `string` (nullable) | No | — |

### Schema: `NotificationListResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `items` | array&lt;[`NotificationResponse`](#schema-notificationresponse)&gt; | Yes | — |
| `total` | `integer` | Yes | — |
| `unread_count` | `integer` | Yes | — |
| `page` | `integer` | Yes | — |
| `page_size` | `integer` | Yes | — |
| `total_pages` | `integer` | Yes | — |

### Schema: `NotificationPreferenceResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `notify_assignments` | `boolean` | Yes | — |
| `notify_status_changes` | `boolean` | Yes | — |
| `notify_comments_mentions` | `boolean` | Yes | — |
| `notify_deadlines` | `boolean` | Yes | — |
| `notify_project_updates` | `boolean` | Yes | — |
| `updated_at` | `string` (date-time) | Yes | — |

### Schema: `NotificationPreferenceUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `notify_assignments` | `boolean` (nullable) | No | — |
| `notify_status_changes` | `boolean` (nullable) | No | — |
| `notify_comments_mentions` | `boolean` (nullable) | No | — |
| `notify_deadlines` | `boolean` (nullable) | No | — |
| `notify_project_updates` | `boolean` (nullable) | No | — |

### Schema: `NotificationResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `actor_id` | `integer` (nullable) | Yes | — |
| `actor_name` | `string` (nullable) | No | — |
| `notification_type` | `string` | Yes | — |
| `title` | `string` | Yes | — |
| `message` | `string` | Yes | — |
| `project_id` | `integer` (nullable) | Yes | — |
| `project_key` | `string` (nullable) | No | — |
| `ticket_id` | `integer` (nullable) | Yes | — |
| `ticket_key` | `string` (nullable) | No | — |
| `is_read` | `boolean` | Yes | — |
| `read_at` | `string` (date-time) (nullable) | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `ProfileUpdateRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `full_name` | `string` | Yes | — |

### Schema: `ProjectAttachmentResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `project_id` | `integer` | Yes | — |
| `uploaded_by_id` | `integer` | Yes | — |
| `uploaded_by_name` | `string` (nullable) | No | — |
| `uploaded_by_email` | `string` (nullable) | No | — |
| `filename` | `string` | Yes | — |
| `content_type` | `string` (nullable) | Yes | — |
| `file_size` | `integer` | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `ProjectCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `name` | `string` | Yes | — |
| `key` | `string` | Yes | — |
| `description` | `string` (nullable) | No | — |
| `icon` | `string` (nullable) | No | — |
| `project_manager_id` | `integer` | Yes | — |
| `team_id` | `integer` | Yes | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `end_date` | `string` (date) (nullable) | No | — |
| `status` | `string` | No | default: `Planning` |
| `visibility` | `string` (nullable) | No | — |

### Schema: `ProjectMemberCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |
| `can_create_tickets` | `boolean` | No | default: `False` |

### Schema: `ProjectMemberPermissionUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `can_create_tickets` | `boolean` | Yes | — |

### Schema: `ProjectMemberRemovalResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `project_id` | `integer` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `joined_at` | `string` (date-time) | Yes | — |
| `left_at` | `string` (date-time) | Yes | — |

### Schema: `ProjectMemberResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `project_id` | `integer` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `user_name` | `string` (nullable) | No | — |
| `email` | `string` (nullable) | No | — |
| `role` | `string` (nullable) | No | — |
| `can_create_tickets` | `boolean` | No | default: `False` |
| `joined_at` | `string` (date-time) | Yes | — |
| `left_at` | `string` (date-time) (nullable) | Yes | — |

### Schema: `ProjectOverviewResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `project` | [`ProjectResponse`](#schema-projectresponse) | Yes | — |
| `member_count` | `integer` | Yes | — |
| `attachment_count` | `integer` | Yes | — |
| `total_tickets` | `integer` | Yes | — |
| `completed_tickets` | `integer` | Yes | — |
| `pending_tickets` | `integer` | Yes | — |
| `overdue_tickets` | `integer` | Yes | — |
| `completion_percentage` | `number` | Yes | — |
| `tickets_by_status` | `object` | Yes | — |
| `tickets_by_priority` | `object` | Yes | — |
| `tickets_by_type` | `object` | Yes | — |
| `recent_activities` | array&lt;[`ProjectRecentActivityItem`](#schema-projectrecentactivityitem)&gt; | Yes | — |

### Schema: `ProjectProgressItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `project_id` | `integer` | Yes | — |
| `project_key` | `string` | Yes | — |
| `project_name` | `string` | Yes | — |
| `total_tickets` | `integer` | Yes | — |
| `completed_tickets` | `integer` | Yes | — |
| `overdue_tickets` | `integer` | Yes | — |
| `completion_rate` | `number` | Yes | — |

### Schema: `ProjectRecentActivityItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `ticket_key` | `string` | Yes | — |
| `user_id` | `integer` (nullable) | Yes | — |
| `user_name` | `string` (nullable) | Yes | — |
| `activity_type` | `string` | Yes | — |
| `description` | `string` | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `ProjectResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `name` | `string` | Yes | — |
| `key` | `string` | Yes | — |
| `description` | `string` (nullable) | Yes | — |
| `icon` | `string` (nullable) | Yes | — |
| `project_manager_id` | `integer` | Yes | — |
| `project_manager_name` | `string` (nullable) | No | — |
| `team_id` | `integer` | Yes | — |
| `team_name` | `string` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | Yes | — |
| `end_date` | `string` (date) (nullable) | Yes | — |
| `status` | `string` | Yes | — |
| `visibility` | `string` (nullable) | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |
| `can_create_tickets` | `boolean` | No | default: `True` |

### Schema: `ProjectUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `name` | `string` (nullable) | No | — |
| `key` | `string` (nullable) | No | — |
| `description` | `string` (nullable) | No | — |
| `icon` | `string` (nullable) | No | — |
| `project_manager_id` | `integer` (nullable) | No | — |
| `team_id` | `integer` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `end_date` | `string` (date) (nullable) | No | — |
| `status` | `string` (nullable) | No | — |
| `visibility` | `string` (nullable) | No | — |

### Schema: `ReportSummaryMetrics`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `total_tickets` | `integer` | Yes | — |
| `completed_tickets` | `integer` | Yes | — |
| `open_tickets` | `integer` | Yes | — |
| `overdue_tickets` | `integer` | Yes | — |
| `completion_rate` | `number` | Yes | — |

### Schema: `ReportsOverviewResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `project_id` | `integer` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `end_date` | `string` (date) (nullable) | No | — |
| `summary` | [`ReportSummaryMetrics`](#schema-reportsummarymetrics) | Yes | — |
| `by_status` | array&lt;[`CountBucket`](#schema-countbucket)&gt; | Yes | — |
| `by_priority` | array&lt;[`CountBucket`](#schema-countbucket)&gt; | Yes | — |
| `by_type` | array&lt;[`CountBucket`](#schema-countbucket)&gt; | Yes | — |
| `sprint_velocity` | array&lt;[`SprintVelocityPoint`](#schema-sprintvelocitypoint)&gt; | Yes | — |
| `assignee_workload` | array&lt;[`AssigneeWorkloadItem`](#schema-assigneeworkloaditem)&gt; | Yes | — |
| `project_progress` | array&lt;[`ProjectProgressItem`](#schema-projectprogressitem)&gt; | Yes | — |

### Schema: `ResetPasswordRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `token` | `string` | Yes | — |
| `new_password` | `string` | Yes | — |

### Schema: `SearchProjectItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `key` | `string` | Yes | — |
| `name` | `string` | Yes | — |
| `status` | `string` | Yes | — |

### Schema: `SearchTeamItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `name` | `string` | Yes | — |
| `description` | `string` (nullable) | No | — |

### Schema: `SearchTicketItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_key` | `string` | Yes | — |
| `title` | `string` | Yes | — |
| `ticket_type` | `string` | Yes | — |
| `status` | `string` | Yes | — |
| `priority` | `string` | Yes | — |
| `project_id` | `integer` | Yes | — |
| `project_key` | `string` | Yes | — |

### Schema: `SearchUserItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `full_name` | `string` | Yes | — |
| `email` | `string` | Yes | — |
| `role` | `string` (nullable) | No | — |

### Schema: `SprintCompleteRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `incomplete_action` | `string` (`move_to_backlog`, `move_to_sprint`) | No | default: `move_to_backlog` |
| `target_sprint_id` | `integer` (nullable) | No | — |

### Schema: `SprintCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `project_id` | `integer` | Yes | — |
| `name` | `string` | Yes | — |
| `goal` | `string` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `end_date` | `string` (date) (nullable) | No | — |

### Schema: `SprintResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `project_id` | `integer` | Yes | — |
| `project_key` | `string` (nullable) | No | — |
| `project_name` | `string` (nullable) | No | — |
| `name` | `string` | Yes | — |
| `goal` | `string` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `end_date` | `string` (date) (nullable) | No | — |
| `status` | `string` (`Planning`, `Active`, `Completed`) | Yes | — |
| `created_by_id` | `integer` | Yes | — |
| `created_by_name` | `string` (nullable) | No | — |
| `started_at` | `string` (date-time) (nullable) | No | — |
| `completed_at` | `string` (date-time) (nullable) | No | — |
| `created_at` | `string` (date-time) | Yes | — |
| `updated_at` | `string` (date-time) | Yes | — |
| `total_tickets` | `integer` | No | default: `0` |
| `completed_tickets` | `integer` | No | default: `0` |
| `pending_tickets` | `integer` | No | default: `0` |
| `progress_percentage` | `number` | No | default: `0.0` |

### Schema: `SprintTicketMembershipRequest`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `ticket_ids` | array&lt;`integer`&gt; | Yes | — |

### Schema: `SprintUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `name` | `string` (nullable) | No | — |
| `goal` | `string` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `end_date` | `string` (date) (nullable) | No | — |

### Schema: `SprintVelocityPoint`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `sprint_id` | `integer` | Yes | — |
| `sprint_name` | `string` | Yes | — |
| `project_key` | `string` | Yes | — |
| `status` | `string` | Yes | — |
| `total_tickets` | `integer` | Yes | — |
| `completed_tickets` | `integer` | Yes | — |
| `total_effort` | `integer` | Yes | — |
| `completed_effort` | `integer` | Yes | — |

### Schema: `TeamCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `name` | `string` | Yes | — |
| `description` | `string` (nullable) | No | — |
| `project_manager_id` | `integer` | Yes | — |

### Schema: `TeamDistributionItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `team_id` | `integer` | Yes | — |
| `team_name` | `string` | Yes | — |
| `project_count` | `integer` | Yes | — |
| `active_ticket_count` | `integer` | Yes | — |

### Schema: `TeamLeadUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |

### Schema: `TeamMemberCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |

### Schema: `TeamMemberRemovalResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `team_id` | `integer` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `joined_at` | `string` (date-time) | Yes | — |
| `left_at` | `string` (date-time) | Yes | — |

### Schema: `TeamMemberResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `team_id` | `integer` | Yes | — |
| `team_name` | `string` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `user_name` | `string` | Yes | — |
| `email` | `string` | Yes | — |
| `role` | `string` | Yes | — |
| `is_team_lead` | `boolean` | Yes | — |
| `joined_at` | `string` (date-time) | Yes | — |
| `left_at` | `string` (date-time) (nullable) | Yes | — |

### Schema: `TeamMemberSummary`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |
| `full_name` | `string` | Yes | — |
| `email` | `string` | Yes | — |
| `role` | `string` | Yes | — |
| `is_team_lead` | `boolean` | No | default: `False` |

### Schema: `TeamPermissionCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |
| `permission` | `string` (`view`, `manage`) | No | default: `view` |

### Schema: `TeamPermissionResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `team_id` | `integer` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `permission` | `string` (`view`, `manage`) | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `TeamPermissionUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `permission` | `string` (`view`, `manage`) | Yes | — |

### Schema: `TeamResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `name` | `string` | Yes | — |
| `description` | `string` (nullable) | Yes | — |
| `team_lead_id` | `integer` (nullable) | Yes | — |
| `team_lead_name` | `string` (nullable) | No | — |
| `project_manager_id` | `integer` (nullable) | Yes | — |
| `project_manager_name` | `string` (nullable) | No | — |
| `is_archived` | `boolean` | No | default: `False` |
| `is_member` | `boolean` | No | default: `False` |
| `project_count` | `integer` | No | default: `0` |
| `members_preview` | array&lt;[`TeamMemberSummary`](#schema-teammembersummary)&gt; | No | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `TeamUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `name` | `string` (nullable) | No | — |
| `description` | `string` (nullable) | No | — |
| `is_archived` | `boolean` (nullable) | No | — |
| `project_manager_id` | `integer` (nullable) | No | — |

### Schema: `TicketActivityListResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `items` | array&lt;[`TicketActivityResponse`](#schema-ticketactivityresponse)&gt; | Yes | — |
| `total` | `integer` | Yes | — |
| `page` | `integer` | Yes | — |
| `page_size` | `integer` | Yes | — |
| `total_pages` | `integer` | Yes | — |

### Schema: `TicketActivityResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `user_id` | `integer` (nullable) | Yes | — |
| `user_name` | `string` (nullable) | Yes | — |
| `user_email` | `string` (nullable) | Yes | — |
| `activity_type` | `string` | Yes | — |
| `description` | `string` | Yes | — |
| `activity_metadata` | `object` (nullable) | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `TicketAssignmentHistoryListResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `items` | array&lt;[`TicketAssignmentHistoryResponse`](#schema-ticketassignmenthistoryresponse)&gt; | Yes | — |
| `total` | `integer` | Yes | — |

### Schema: `TicketAssignmentHistoryResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `old_assignee_id` | `integer` (nullable) | Yes | — |
| `old_assignee_name` | `string` (nullable) | Yes | — |
| `new_assignee_id` | `integer` (nullable) | Yes | — |
| `new_assignee_name` | `string` (nullable) | Yes | — |
| `old_tester_id` | `integer` (nullable) | Yes | — |
| `old_tester_name` | `string` (nullable) | Yes | — |
| `new_tester_id` | `integer` (nullable) | Yes | — |
| `new_tester_name` | `string` (nullable) | Yes | — |
| `changed_by_id` | `integer` | Yes | — |
| `changed_by_name` | `string` | Yes | — |
| `changed_by_email` | `string` | Yes | — |
| `changed_at` | `string` (date-time) | Yes | — |

### Schema: `TicketAttachmentResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `uploaded_by_id` | `integer` | Yes | — |
| `uploaded_by_name` | `string` (nullable) | No | — |
| `uploaded_by_email` | `string` (nullable) | No | — |
| `filename` | `string` | Yes | — |
| `content_type` | `string` (nullable) | Yes | — |
| `file_size` | `integer` | Yes | — |
| `created_at` | `string` (date-time) | Yes | — |

### Schema: `TicketCommentCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `content` | `string` | Yes | — |
| `parent_comment_id` | `integer` (nullable) | No | — |
| `mention_user_ids` | array&lt;`integer`&gt; | No | — |

### Schema: `TicketCommentMentionResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `mentioned_user_id` | `integer` | Yes | — |
| `mentioned_user_name` | `string` | Yes | — |

### Schema: `TicketCommentResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `user_id` | `integer` | Yes | — |
| `author_name` | `string` (nullable) | No | — |
| `author_email` | `string` (nullable) | No | — |
| `parent_comment_id` | `integer` (nullable) | Yes | — |
| `content` | `string` | Yes | — |
| `is_edited` | `boolean` | No | default: `False` |
| `created_at` | `string` (date-time) | Yes | — |
| `updated_at` | `string` (date-time) | Yes | — |
| `mentions` | array&lt;[`TicketCommentMentionResponse`](#schema-ticketcommentmentionresponse)&gt; | No | — |

### Schema: `TicketCommentUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `content` | `string` | Yes | — |
| `mention_user_ids` | array&lt;`integer`&gt; (nullable) | No | — |

### Schema: `TicketCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `project_id` | `integer` | Yes | — |
| `title` | `string` | Yes | — |
| `description` | `string` (nullable) | No | — |
| `ticket_type` | `string` (`Epic`, `Story`, `Task`, `Subtask`, `Bug`, `Improvement`, `Technical Debt`) | No | default: `Task` |
| `status` | `string` (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`) | No | default: `Backlog` |
| `priority` | `string` (`Low`, `Medium`, `High`, `Critical`) | No | default: `Medium` |
| `assignee_id` | `integer` (nullable) | No | — |
| `tester_id` | `integer` (nullable) | No | — |
| `parent_ticket_id` | `integer` (nullable) | No | — |
| `sprint_id` | `integer` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `due_date` | `string` (date) (nullable) | No | — |
| `estimated_effort` | `number` (nullable) | No | — |
| `labels` | array&lt;`string`&gt; | No | — |

### Schema: `TicketDeleteResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `message` | `string` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `ticket_key` | `string` | Yes | — |
| `deleted_at` | `string` (date-time) | Yes | — |

### Schema: `TicketListResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `items` | array&lt;[`TicketResponse`](#schema-ticketresponse)&gt; | Yes | — |
| `total` | `integer` | Yes | — |
| `page` | `integer` | Yes | — |
| `page_size` | `integer` | Yes | — |
| `total_pages` | `integer` | Yes | — |

### Schema: `TicketResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `project_id` | `integer` | Yes | — |
| `ticket_key` | `string` | Yes | — |
| `title` | `string` | Yes | — |
| `description` | `string` (nullable) | Yes | — |
| `ticket_type` | `string` (`Epic`, `Story`, `Task`, `Subtask`, `Bug`, `Improvement`, `Technical Debt`) | Yes | — |
| `status` | `string` (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`) | Yes | — |
| `priority` | `string` (`Low`, `Medium`, `High`, `Critical`) | Yes | — |
| `reporter_id` | `integer` | Yes | — |
| `reporter_name` | `string` (nullable) | No | — |
| `assignee_id` | `integer` (nullable) | Yes | — |
| `assignee_name` | `string` (nullable) | No | — |
| `tester_id` | `integer` (nullable) | Yes | — |
| `tester_name` | `string` (nullable) | No | — |
| `parent_ticket_id` | `integer` (nullable) | Yes | — |
| `sprint_id` | `integer` (nullable) | No | — |
| `sprint_name` | `string` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | Yes | — |
| `due_date` | `string` (date) (nullable) | Yes | — |
| `estimated_effort` | `number` (nullable) | Yes | — |
| `labels` | array&lt;[`LabelResponse`](#schema-labelresponse)&gt; | No | — |
| `comments_count` | `integer` | No | default: `0` |
| `attachments_count` | `integer` | No | default: `0` |
| `completed_at` | `string` (date-time) (nullable) | Yes | — |
| `completed_by_id` | `integer` (nullable) | Yes | — |
| `completed_by_name` | `string` (nullable) | No | — |
| `is_deleted` | `boolean` | No | default: `False` |
| `deleted_at` | `string` (date-time) (nullable) | No | — |
| `deleted_by_id` | `integer` (nullable) | No | — |
| `created_at` | `string` (date-time) | Yes | — |
| `updated_at` | `string` (date-time) | Yes | — |

### Schema: `TicketStatusHistoryListResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `items` | array&lt;[`TicketStatusHistoryResponse`](#schema-ticketstatushistoryresponse)&gt; | Yes | — |
| `total` | `integer` | Yes | — |

### Schema: `TicketStatusHistoryResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `ticket_id` | `integer` | Yes | — |
| `old_status` | `string` (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`) | Yes | — |
| `new_status` | `string` (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`) | Yes | — |
| `changed_by_id` | `integer` | Yes | — |
| `changed_by_name` | `string` | Yes | — |
| `changed_by_email` | `string` | Yes | — |
| `changed_at` | `string` (date-time) | Yes | — |

### Schema: `TicketUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `title` | `string` (nullable) | No | — |
| `description` | `string` (nullable) | No | — |
| `ticket_type` | `string` (`Epic`, `Story`, `Task`, `Subtask`, `Bug`, `Improvement`, `Technical Debt`) (nullable) | No | — |
| `status` | `string` (`Backlog`, `To Do`, `In Progress`, `In Review`, `Testing`, `Done`, `Blocked`, `Reopened`, `Cancelled`) (nullable) | No | — |
| `priority` | `string` (`Low`, `Medium`, `High`, `Critical`) (nullable) | No | — |
| `assignee_id` | `integer` (nullable) | No | — |
| `tester_id` | `integer` (nullable) | No | — |
| `parent_ticket_id` | `integer` (nullable) | No | — |
| `sprint_id` | `integer` (nullable) | No | — |
| `start_date` | `string` (date) (nullable) | No | — |
| `due_date` | `string` (date) (nullable) | No | — |
| `estimated_effort` | `number` (nullable) | No | — |
| `labels` | array&lt;`string`&gt; (nullable) | No | — |

### Schema: `TokenResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `message` | `string` | No | default: `Login successful` |

### Schema: `UserCreate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `full_name` | `string` | Yes | — |
| `email` | `string` (email) | Yes | — |
| `password` | `string` | Yes | — |
| `role` | `string` (`Admin`, `Project Manager`, `Developer`, `Tester`) | Yes | — |

### Schema: `UserLogin`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `email` | `string` (email) | Yes | — |
| `password` | `string` | Yes | — |

### Schema: `UserRegister`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `full_name` | `string` | Yes | — |
| `email` | `string` (email) | Yes | — |
| `password` | `string` | Yes | — |

### Schema: `UserResponse`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `id` | `integer` | Yes | — |
| `full_name` | `string` | Yes | — |
| `email` | `string` (email) | Yes | — |
| `role_id` | `integer` | Yes | — |
| `role` | `string` | Yes | — |
| `is_active` | `boolean` | Yes | — |

### Schema: `UserRoleUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `role` | `string` (`Admin`, `Project Manager`, `Developer`, `Tester`) | Yes | — |

### Schema: `UserStatusUpdate`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `is_active` | `boolean` | Yes | — |

### Schema: `ValidationError`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `loc` | array&lt;`string` \| `integer`&gt; | Yes | — |
| `msg` | `string` | Yes | — |
| `type` | `string` | Yes | — |
| `input` | `object` | No | — |
| `ctx` | `object` | No | — |

### Schema: `WorkloadItem`

| Field | Type | Required | Description / Default |
| :--- | :--- | :---: | :--- |
| `user_id` | `integer` | Yes | — |
| `user_name` | `string` | Yes | — |
| `role` | `string` | Yes | — |
| `assigned_count` | `integer` | Yes | — |
| `in_progress_count` | `integer` | Yes | — |
| `completed_count` | `integer` | Yes | — |
