import {
  Navigate,
  Outlet,
  ScrollRestoration,
  createBrowserRouter,
} from "react-router-dom";
import Home from "../pages/Home";
import BlogPage from "../pages/Blog";

import NotFound from "../pages/NotFound";

const mongodbBackupCanonical = "/blog/mongodb-automated-backup-recovery";

export const router = createBrowserRouter([
  {
    element: (
      <>
        <Outlet />
        <ScrollRestoration />
      </>
    ),
    children: [
      { path: "/", element: <Home /> },
      {
        path: "/projects/:slug",
        lazy: async () => ({
          Component: (await import("../pages/ProjectDetails")).default,
        }),
      },
      { path: "/blog", element: <BlogPage /> },
      {
        path: "/practice",
        lazy: async () => ({
          Component: (await import("../pages/PracticeLab")).default,
        }),
      },
      {
        path: "/practice/mongodb-quest",
        lazy: async () => ({
          Component: (await import("../pages/MongoQuest")).default,
        }),
      },
      {
        path: "/practice/:slug",
        lazy: async () => ({
          Component: (await import("../pages/PracticeLab")).default,
        }),
      },

      // Search-friendly aliases and old links redirect to one canonical article URL.
      {
        path: "/blog/mongodb-backup",
        element: <Navigate to={mongodbBackupCanonical} replace />,
      },
      {
        path: "/blog/mongodb-backup-recovery",
        element: <Navigate to={mongodbBackupCanonical} replace />,
      },
      {
        path: "/blog/mongodb-backup-and-restore",
        element: <Navigate to={mongodbBackupCanonical} replace />,
      },
      {
        path: "/blog/mongodb-restore-deleted-data",
        element: <Navigate to={mongodbBackupCanonical} replace />,
      },
      {
        path: "/blog/mongodump-mongorestore",
        element: <Navigate to={mongodbBackupCanonical} replace />,
      },

      {
        path: "/blog/:slug",
        lazy: async () => ({
          Component: (await import("../pages/BlogDetails")).default,
        }),
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
