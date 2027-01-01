import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import {
  ChakraProvider,
  Text,
  extendTheme,
} from "@chakra-ui/react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import AuthProvider from "./components/context/AuthContext.jsx";
import ProtectedRoute from "./components/shared/ProtectedRoute.jsx";
import "./index.css";
import { FavoritesProvider } from "./hooks/use-shopping-favorites.jsx";
import { PaginationProvider } from "./components/context/PaginationContext.jsx";
import { panelTheme } from "./theme/panelTheme.js";

const Customer = lazy(() => import("./Customer.jsx"));
const Home = lazy(() => import("./Home.jsx"));
const Product = lazy(() => import("./Product.jsx"));
const StoreSettings = lazy(() => import("./StoreSettings.jsx"));
const PlanBilling = lazy(() => import("./PlanBilling.jsx"));
const Categories = lazy(() => import("./Categories.jsx"));
const Reviews = lazy(() => import("./Reviews.jsx"));
const Profile = lazy(() => import("./Profile.jsx"));
const Login = lazy(() => import("./components/login/Login.jsx"));
const Signup = lazy(() => import("./components/signup/Signup.jsx"));

const withLoadingFallback = (element) => (
  <Suspense fallback={<Text p={8}>Carregando…</Text>}>
    {element}
  </Suspense>
);


const theme = extendTheme(panelTheme);


const router = createBrowserRouter([
  {
    path: "/",
    element: withLoadingFallback(<Login />),
  },
  {
    path: "/signup",
    element: withLoadingFallback(<Signup />),
  },
  {
    path: "dashboard",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Home />
      </ProtectedRoute>,
    ),
  },
  {
    path: "dashboard/sales",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Home view="sales" />
      </ProtectedRoute>,
    ),
  },
  {
    path: "dashboard/profile",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Profile />
      </ProtectedRoute>,
    ),
  },
  {
    path: "dashboard/customers",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Customer />
      </ProtectedRoute>,
    ),
  },
  {
    path: "dashboard/products",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Product />
      </ProtectedRoute>,
    ),
  },
      {
        path: "dashboard/store",
        element: withLoadingFallback(
          <ProtectedRoute>
            <StoreSettings section="store" />
          </ProtectedRoute>,
        ),
      },
      {
        path: "dashboard/payments",
        element: withLoadingFallback(
          <ProtectedRoute>
            <StoreSettings section="payments" />
          </ProtectedRoute>,
        ),
      },
      {
        path: "dashboard/plan",
        element: withLoadingFallback(
          <ProtectedRoute>
            <PlanBilling />
          </ProtectedRoute>,
        ),
      },
      {
        path: "dashboard/shipping",
        element: withLoadingFallback(
          <ProtectedRoute>
            <StoreSettings section="shipping" />
          </ProtectedRoute>,
        ),
      },
  {
    path: "dashboard/categories",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Categories />
      </ProtectedRoute>,
    ),
  },
  {
    path: "dashboard/reviews",
    element: withLoadingFallback(
      <ProtectedRoute>
        <Reviews />
      </ProtectedRoute>,
    ),
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ChakraProvider theme={theme}>
      <FavoritesProvider>
        <AuthProvider>
          <PaginationProvider>
            <RouterProvider router={router} />
          </PaginationProvider>
        </AuthProvider>
      </FavoritesProvider>
    </ChakraProvider>
  </React.StrictMode>,
);
