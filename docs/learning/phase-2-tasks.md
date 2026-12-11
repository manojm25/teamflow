# Phase 2 exercise: build the Tasks module yourself

This is your first module built solo. Copy the *pattern* of `modules/projects`, not the code line by line, and make sure you understand every line you write.

## Requirements

A task has: `orgId`, `projectId`, `number` (1, 2, 3… per project), `title`, `description`, `status` (`todo` | `in_progress` | `done`), `priority` (`low` | `medium` | `high`), `assigneeId` (optional, **must be a member of the same org**), `dueDate` (optional), `createdBy`.

Routes under `/api/v1/orgs/:orgId/projects/:projectId/tasks`:
- `GET /` with filters `?status=`, `?assigneeId=`, and cursor pagination
- `POST /`, `GET /:taskId`, `PATCH /:taskId`, `DELETE /:taskId`

## Steps

1. **Permissions:** add `task:read`, `task:create`, `task:update` and `task:delete` to `rbac.ts`. Decide which roles get which, and why.
2. **Model:** which indexes? Think about your queries first: "tasks in project X with status Y", "tasks assigned to me". Every index starts with `orgId`.
3. **The project must belong to the org.** Before anything else, load the project with `{ _id: projectId, orgId }`. Otherwise someone could attach tasks to another org's project.
4. **Task numbers (`WEB-42`):** two people create a task at the same moment. How do you avoid both getting 42? Hint: a `counters` collection updated with `findOneAndUpdate({ ... }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' })`, which is atomic.
5. **Assignee check:** the assignee must have a `Membership` in this org. Add a test where the assignee belongs to a different org: it must fail.
6. **Tests to write first:**
   - A guest can read tasks but not create them.
   - A user in org B can't read a task of org A, even with the right ids.
   - Creating 10 tasks in parallel (`Promise.all`) gives numbers 1–10 with no duplicates.
   - Deleting a project: what should happen to its tasks? Decide, write an ADR, and test it.

## When you're stuck
Ask me. Paste the error and what you tried. I'll explain the *why* rather than just handing over the fix.
