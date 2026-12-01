# Comment Module Documentation

## 1. Overview & Architecture

The `comment` module implements full CRUD operations for comments (and replies via `parentId`) under `/api/comment`, following the exact same layered structure as `post` and `user`:

```text
src/app/comment/
├── controller/
│   └── comment.controller.ts       # HTTP layer (extracts auth user, calls CommentService, returns JSON)
├── dto/
│   └── comment.dto.ts              # TypeScript DTO types inferred from Zod schemas
├── interface/
│   └── comment.interface.ts        # IComment contract (mirrors IUser / IPost pattern)
├── model/
│   └── comment.model.ts            # Mongoose Schema & Comment model
├── repository/
│   └── comment.repository.ts       # Data-access layer extending AbstractRepository<IComment>
├── service/
│   └── comment.service.ts          # Business logic, post checks, ownership rules, count updates
├── validation/
│   └── comment.validation.ts       # Zod strictObject schemas for body & route params
├── error.ts                        # Module AppError definitions (400, 403, 404)
└── route.ts                        # Express Router with authGuard & validate middleware
```

---

## 2. Dependency Injection (DI) & Singleton Pattern

The `comment` module is wired into **`tsyringe`** alongside `post` and `user`.

### Injection Tokens (`src/lib/di/token.ts`)
- `TOKENS.CommentRepository`
- `TOKENS.CommentService`
- `TOKENS.CommentController`
- `TOKENS.PostRepository` *(injected into `CommentService` to verify posts, check `allowsComments`, update `commentsCount`, and verify post ownership when deleting comments)*

### Singleton Registration (`src/lib/di/container.ts`)
All layers are registered as singletons:

```ts
container.registerSingleton(TOKENS.CommentRepository, CommentRepository);
container.registerSingleton(TOKENS.CommentService, CommentService);
container.registerSingleton(TOKENS.CommentController, CommentController);
```

- **Why Singleton?** One shared instance of `CommentRepository`, `CommentService`, and `CommentController` serves all requests, keeping memory usage low and architecture consistent across modules.
- **Avoiding circular service dependencies:** `CommentService` injects `PostRepository` (not `PostService`) and `PostService` injects `CommentRepository` (not `CommentService`), so the DI graph stays acyclic while sharing repository singletons.
- **How dependencies flow:**
  1. `CommentRepository` (`@injectable()`) extends `AbstractRepository<IComment>` and wraps the Mongoose `Comment` model.
  2. `CommentService` (`@injectable()`) injects `@inject(TOKENS.CommentRepository)` and `@inject(TOKENS.PostRepository)`.
  3. `CommentController` (`@injectable()`) injects `@inject(TOKENS.CommentService)`.
  4. `src/app/comment/route.ts` resolves the singleton controller once via `container.resolve<CommentController>(TOKENS.CommentController)`.

---

## 3. Data Model & Interface

- **Interface (`src/app/comment/interface/comment.interface.ts`)**: `IComment`
  - `content: string`
  - `userId: Types.ObjectId`
  - `postId: Types.ObjectId`
  - `parentId?: Types.ObjectId | null`
  - `reactionsCount: number`
  - `isDeleted: boolean`
- **Model (`src/app/comment/model/comment.model.ts`)**:
  - `content`: required, trimmed, `1`–`200` characters
  - `userId`: required `ObjectId` referencing `"User"`
  - `postId`: required `ObjectId` referencing `"Post"`
  - `parentId`: optional `ObjectId` referencing `"Comment"` (default `null`, used for replies)
  - `reactionsCount`: default `0`
  - `isDeleted`: default `false` (soft delete)
  - `timestamps: true` (`createdAt`, `updatedAt`)

---

## 4. Validation & Middleware

Routes validate both params and body via `validate(...)` (`src/lib/validation/validate.ts`) using **Zod** `z.strictObject` schemas from `src/app/comment/validation/comment.validation.ts`:

- **`commentPostIdParamSchema`**: validates `:postId` is a valid MongoDB `ObjectId`.
- **`commentIdParamSchema`**: validates `:id` is a valid MongoDB `ObjectId`.
- **`createCommentSchema`**:
  - `content`: trimmed string, `1`–`200` characters (required)
  - `parentId`: valid MongoDB `ObjectId` string (optional)
- **`updateCommentSchema`**:
  - `content`: trimmed string, `1`–`200` characters (required)

---

## 5. Authentication, Authorization & Post Sync

- All routes under `/api/comment` run `authGuard` (`src/lib/auth/guard.ts`), accepting `access_token` cookies or `Authorization: Bearer <token>`.
- **Creating comments:**
  - Target post must exist and not be deleted (`404` otherwise).
  - Target post must have `allowsComments: true` (`403` `Comments are disabled for this post` otherwise).
  - If `parentId` is provided, the parent comment must exist, not be deleted, and belong to the same `postId` (`404` otherwise).
  - Increments `post.commentsCount` by `1`.
- **Updating comments:** Only the **comment owner** (`comment.userId === userId`) can update (`403` otherwise).
- **Deleting comments:** Either the **comment owner** (`comment.userId === userId`) **or** the **post owner** (`post.userId === userId`) can soft-delete the comment (`403` otherwise), and `post.commentsCount` is decremented by `1` when positive.

---

## 6. Comment API Endpoints (`/api/comment`)

### 1. Create Comment
- **Endpoint:** `POST /api/comment/post/:postId`
- **Auth:** Required
- **Middleware:** `authGuard`, `validate({ params: commentPostIdParamSchema, body: createCommentSchema })`
- **Body:**
  ```json
  {
    "content": "Great post!"
  }
  ```
  *(Optional reply: include `"parentId": "<comment_id>"`.)*
- **Success (`201`):** Returns `{ message: "Comment created successfully", success: true, data: comment }`
- **Errors:** `400` (validation/ID error), `403` (`Comments are disabled for this post`), `404` (`Post not found` / `Parent comment not found for this post`)

### 2. Get Post Comments
- **Endpoint:** `GET /api/comment/post/:postId`
- **Auth:** Required
- **Middleware:** `authGuard`, `validate({ params: commentPostIdParamSchema })`
- **Behavior:** Verifies post exists, then returns all non-deleted comments for `postId` sorted newest first (`createdAt: -1`).
- **Success (`200`):** Returns `{ message: "Comments retrieved successfully", success: true, data: comments }`
- **Errors:** `400`, `404` (`Post not found`)

### 3. Get Single Comment
- **Endpoint:** `GET /api/comment/:id`
- **Auth:** Required
- **Middleware:** `authGuard`, `validate({ params: commentIdParamSchema })`
- **Success (`200`):** Returns `{ message: "Comment retrieved successfully", success: true, data: comment }`
- **Errors:** `400`, `404` (`Comment not found`)

### 4. Update Comment (Comment Owner Only)
- **Endpoint:** `PATCH /api/comment/:id`
- **Auth:** Required (comment owner only)
- **Middleware:** `authGuard`, `validate({ params: commentIdParamSchema, body: updateCommentSchema })`
- **Body:**
  ```json
  {
    "content": "Updated comment text"
  }
  ```
- **Success (`200`):** Returns `{ message: "Comment updated successfully", success: true, data: comment }`
- **Errors:** `400`, `403` (`You are not authorized to modify this comment`), `404`

### 5. Delete Comment (Comment Owner or Post Owner)
- **Endpoint:** `DELETE /api/comment/:id`
- **Auth:** Required (comment owner or post owner)
- **Middleware:** `authGuard`, `validate({ params: commentIdParamSchema })`
- **Success (`200`):** Returns `{ message: "Comment deleted successfully", success: true }`
- **Errors:** `400`, `403` (`You are not authorized to modify this comment`), `404`
