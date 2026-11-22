SupportDesk – Database Design Notes

1. Project Overview

SupportDesk uses PostgreSQL as its relational database and Prisma ORM to manage database models and relationships.

2. Database Entities

The database contains six main entities:

1. User: Stores user details such as name, email, password and role.
2. Ticket: Stores ticket title, description, status, priority and assigned users.
3. Comment: Stores comments added to tickets by users.
4. Tag: Stores labels used to categorize tickets.
5. Attachment: Stores file names and file references associated with tickets.
6. AuditLog: Records important activities and changes made to tickets.

3. User Roles

* Customer
* Agent
* Admin

4. Ticket Status

* Open
* In Progress
* Waiting on Customer
* Resolved
* Closed

5. Ticket Priority

* P1 – Critical
* P2 – High
* P3 – Medium
* P4 – Low

6. Relationships

* One user can create multiple tickets.
* One agent can be assigned multiple tickets.
* One ticket can have multiple comments.
* One user can write multiple comments.
* Tickets can have multiple tags, and tags can belong to multiple tickets.
* One ticket can have multiple attachments.
* Audit logs record important ticket activities.

7. Database Constraints

* Primary keys uniquely identify each record.
* Foreign keys maintain relationships between tables.
* User email addresses must be unique.
* Required fields cannot be empty.
* Ticket status and priority use defined values.

8. Indexing

Indexes are useful for improving database search performance.

Planned indexes:

* User email
* Ticket status
* Ticket priority
* Ticket customer ID
* Ticket assigned agent ID

9. Technology Used

* PostgreSQL 16
* Prisma ORM
* TypeScript
* Docker

10. Sample Data

The database was seeded using the existing samples/support-tickets.csv file through the Prisma seed script. A total of 50 fictional tickets were successfully inserted into the Ticket table and verified using SQL.