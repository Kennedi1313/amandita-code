import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const signupUrl = new URL(
  "/login",
  import.meta.env.VITE_PORTAL_URL || "http://localhost:5174",
).href;

export default function Signup() {
  const { isCustomerAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isCustomerAuthenticated()) {
      navigate("/dashboard", { replace: true });
    } else {
      window.location.replace(signupUrl);
    }
  }, [isCustomerAuthenticated, navigate]);

  return <a href={signupUrl}>Continuar para o cadastro da loja</a>;
}
