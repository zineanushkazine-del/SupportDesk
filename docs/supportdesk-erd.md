```mermaid
erDiagram
    USER {
        String id PK
        String name
        String email UK
        String passwordHash
        UserRole role
        DateTime createdAt
    }

    TICKET {
        String id PK
        String title
        String description
        TicketStatus status
        TicketPriority priority
        DateTime createdAt
        DateTime updatedAt
        String customerId FK
        String assigneeId FK
    }

    COMMENT {
        String id PK
        String content
        DateTime createdAt
        String ticketId FK
        String authorId FK
    }

    TAG {
        String id PK
        String name UK
    }

    ATTACHMENT {
        String id PK
        String fileName
        String fileUrl
        DateTime createdAt
        String ticketId FK
    }

    AUDITLOG {
        String id PK
        String action
        String details
        DateTime createdAt
        String ticketId FK "optional"
        String userId FK
    }

USER ||--o{ TICKET : creates
USER o|--o{ TICKET : assigned_to
USER ||--o{ COMMENT : writes
USER ||--o{ AUDITLOG : performs
TICKET ||--o{ COMMENT : contains
TICKET ||--o{ ATTACHMENT : has
TICKET o|--o{ AUDITLOG : records
TICKET }o--o{ TAG : has
```