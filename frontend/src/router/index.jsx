import { createBrowserRouter, Navigate } from 'react-router-dom';
import IssuesList from '../views/IssuesList';
import IssueCreate from '../views/IssueCreate'
import IssueDetail from '../views/IssueDetail';
import IssueBulkCreate from '../views/IssueBulkCreate';
import Profile from '../views/Profile';
import UserProfile from '../views/UserProfile';
import Settings from '../views/Settings';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/issues" replace />,
  },
  {
    path: '/issues',
    element: <IssuesList />,
  },
  {
    path: '/issues/new',
    element: <IssueCreate />,
  },
  {
    path: '/issues/:id',
    element: <IssueDetail />,
  },
  {
    path: '/issues/bulk',
    element: <IssueBulkCreate />,
  },
  {
    path: "/profile",
    element: <Profile />,
  },
  {
    path: "/users/:id",
    element: <UserProfile />,
  },
  {
    path: "/settings/*",
    element: <Settings />,
  },
  {
    path: '*',
    element: <div style={{ padding: '20px' }}><h3>Error 404: Pàgina no trobada</h3></div>,
  },
]);