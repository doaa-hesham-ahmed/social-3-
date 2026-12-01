# Post Module Documentation

## 1. Overview & Architecture

The `post` module implements full CRUD operations for user posts under `/api/post` using a layered architecture that matches the `user` and `comment` modules:

```text
src/app/post/
├── controller/
│   └── post.controller.ts       # HTTP layer (extracts auth user, calls PostService, returns JSON)
├── dto/
│   └── post.dto.ts              # TypeScript DTO types inferred from Zod schemas
├── interface/
│   └── post.interface.ts        # IPost contract (mirrors IUser pattern)
├── model/
│   └── post.model.ts            # Mongoose Schema & Post model
├── repository/
│   └── post.repository.ts       # Data-access layer extending AbstractRepository<IPost>
├── service/
│   └── post.service.ts          # Business logic, ownership checks, soft-delete cascade
├── validation/
│   └── post.validation.ts       # Zod strictObject schemas for body & route params
├── error.ts                     # Module AppError definitions (400, 403, 404)
└── route.ts                     # Express Router with authGuard & validate middleware
```

---

## 2. Dependency Injection (DI) & Singleton Pattern

The module uses **`tsyringe`** (`reflect-metadata` imported in `src/server.ts`) so each layer depends on abstractions/tokens rather than instantiating dependencies directly.

### Injection Tokens (`src/lib/di/token.ts`)
- `TOKENS.PostRepository`
- `TOKENS.PostService`
- `TOKENS.PostController`
- `TOKENS.CommentRepository` *(injected into `PostService` for soft-deleting a post's comments on post deletion)*

### Singleton Registration (`src/lib/di/container.ts`)
All three layers are registered once at startup using `container.registerSingleton(...)`:

```ts
container.registerSingleton(TOKENS.PostRepository, PostRepository);
container.registerSingleton(TOKENS.PostService, PostService);
container.registerSingleton(TOKENS.PostController, PostController);
```

- **Why Singleton?** A single instance of `PostRepository`, `PostService`, and `PostController` is created and shared across all incoming HTTP requests, avoiding repeated object instantiation while keeping every class stateless.
- **How dependencies flow:**
  1. `PostRepository` (`@injectable()`) extends `AbstractRepository<IPost>` and wraps the Mongoose `Post` model.
  2. `PostService` (`@injectable()`) injects `@inject(TOKENS.PostRepository)` and `@inject(TOKENS.CommentRepository)`.
  3. `PostController` (`@injectable()`) injects `@inject(TOKENS.PostService)`.
  4. `src/app/post/route.ts` resolves the singleton controller once via `container.resolve<PostController>(TOKENS.PostController)`.

---

## 3. Data Model & Interface

- **Interface (`src/app/post/interface/post.interface.ts`)**: `IPost`
  - `content: string`
  - `userId: Types.ObjectId`
  - `commentsCount: number`
  - `reactionsCount: number`
  - `allowsComments: boolean`
  - `isDeleted: boolean`
- **Model (`src/app/post/model/post.model.ts`)**:
  - `content`: required, trimmed, `1`–`200` characters
  - `userId`: required `ObjectId` referencing `"User"`
  - `commentsCount`: default `0`
  - `reactionsCount`: default `0`
  - `allowsComments`: default `true`
  - `isDeleted`: default `false` (soft delete)
  - `timestamps: true` (`createdAt`, `updatedAt`)

---

## 4. Validation & Middleware

Validation is implemented as reusable Express middleware (`validate(...)`) in `src/lib/validation/validate.ts` using **Zod** (`z.strictObject`), rejecting unknown keys and returning `400 Bad Request` via `AppError` on invalid input:

- **`postIdParamSchema`**: validates `:id` is a valid MongoDB `ObjectId`.
- **`createPostSchema`**:
  - `content`: trimmed string, `1`–`200` characters (required)
  - `allowsComments`: boolean (optional)
- **`updatePostSchema`**:
  - `content`: trimmed string, `1`–`200` characters (optional)
  - `allowsComments`: boolean (optional)
  - `.refine(...)`: requires at least one of `content` or `allowsComments`.

---

## 5. Authentication & Ownership Rules

- All routes under `/api/post` run `authGuard` (`src/lib/auth/guard.ts`), which verifies the JWT from:
  - `Authorization: Bearer <token>` (or raw token in `Authorization` / `x-access-token` / `token` header), or
  - `access_token` cookie (`Cookie: access_token=...`).
- `getAuthUserId(req)` extracts the logged-in user's ID from `req.user.id`.
- **Ownership**: `updatePost` and `deletePost` verify `post.userId.toString() === userId`; otherwise `unauthorizedPostAction` (`403`) is thrown.
- **Soft Delete**: `deletePost` sets `isDeleted: true` on the post and soft-deletes all comments belonging to that post via `commentRepository.softDeleteByPostId(postId)`.

---

## 6. Post API Endpoints (`/api/post`)

### 1. Create Post
- **Endpoint:** `POST /api/post`
- **Auth:** Required
- **Middleware:** `authGuard`, `validate(createPostSchema)`
- **Body:**
  ```json
  {
    "content": "My first post",
    "allowsComments": true
  }
  ```
- **Success (`201`):** Returns `{ message: "Post created successfully", success: true, data: post }`

### 2. Get All Posts (Logged-in User)
- **Endpoint:** `GET /api/post`
- **Auth:** Required
- **Middleware:** `authGuard`
- **Behavior:** Returns all non-deleted posts where `userId` matches the logged-in user, sorted newest first (`createdAt: -1`).
- **Success (`200`):** Returns `{ message: "Posts retrieved successfully", success: true, data: posts }`

### 3. Get Single Post
- **Endpoint:** `GET /api/post/:id`
- **Auth:** Required
- **Middleware:** `authGuard`, `validate({ params: postIdParamSchema })`
- **Success (`200`):** Returns `{ message: "Post retrieved successfully", success: true, data: post }`
- **Errors:** `400` (`Invalid post ID`), `404` (`Post not found`)

### 4. Update Post (Owner Only)
- **Endpoint:** `PATCH /api/post/:id`
- **Auth:** Required (post owner only)
- **Middleware:** `authGuard`, `validate({ params: postIdParamSchema, body: updatePostSchema })`
- **Body:**
  ```json
  {
    "content": "Updated post content",
    "allowsComments": false
  }
  ```
- **Success (`200`):** Returns `{ message: "Post updated successfully", success: true, data: post }`
- **Errors:** `400`, `403` (`You are not authorized to modify this post`), `404`

### 5. Delete Post (Owner Only)
- **Endpoint:** `DELETE /api/post/:id`
- **Auth:** Required (post owner only)
- **Middleware:** `authGuard`, `validate({ params: postIdParamSchema })`
- **Success (`200`):** Returns `{ message: "Post deleted successfully", success: true }`
- **Errors:** `400`, `403`, `404`
