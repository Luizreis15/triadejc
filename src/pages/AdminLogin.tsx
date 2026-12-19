import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useAdminRole } from "@/hooks/useAdminRole";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { Shield } from "lucide-react";

const emailSchema = z.string().email("Digite um e-mail válido");
const passwordSchema = z.string().min(6, "A senha deve ter pelo menos 6 caracteres");

export default function AdminLogin() {
  const navigate = useNavigate();
  const { user, signInWithPassword, loading: authLoading } = useAuth();
  const { isAdmin, isLoading: roleLoading } = useAdminRole();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Redireciona para painel admin se já estiver logado como admin
  useEffect(() => {
    if (user && !roleLoading) {
      if (isAdmin) {
        navigate("/admin", { replace: true });
      } else if (!authLoading) {
        // Usuário logado mas não é admin
        toast({
          title: "Acesso restrito",
          description: "Esta área é exclusiva para administradores.",
          variant: "destructive",
        });
      }
    }
  }, [user, isAdmin, roleLoading, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      toast({
        title: "Erro",
        description: emailResult.error.errors[0].message,
        variant: "destructive",
      });
      return;
    }

    const passwordResult = passwordSchema.safeParse(password);
    if (!passwordResult.success) {
      toast({
        title: "Erro",
        description: passwordResult.error.errors[0].message,
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await signInWithPassword(email, password);
      if (error) {
        let message = error.message;
        if (error.message.includes("Invalid login credentials")) {
          message = "E-mail ou senha incorretos.";
        }
        toast({
          title: "Erro ao entrar",
          description: message,
          variant: "destructive",
        });
      }
      // O useEffect vai verificar se é admin e redirecionar
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || (user && roleLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#3A4129]">
        <div className="w-8 h-8 border-2 border-[#F6F3EC] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#3A4129] flex flex-col">
      
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-8"
        >
          <div className="w-20 h-20 bg-[#F6F3EC]/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-10 h-10 text-[#B69A5C]" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#F6F3EC]">Painel Administrativo</h1>
          <p className="text-[#D8CDBD] mt-2">Acesso restrito</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="w-full max-w-sm"
        >
          <div className="bg-[#535C3D]/70 backdrop-blur-sm rounded-2xl p-6 shadow-xl border border-[#6B7350]">
            <h2 className="text-xl font-semibold text-center mb-6 text-[#F6F3EC]">
              Login de Administrador
            </h2>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-[#E5DCCB] mb-2"
                >
                  E-mail
                </label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 bg-[#F6F3EC]/10 border-[#8A8F78] text-[#F6F3EC] placeholder:text-[#B5AE99]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-[#E5DCCB] mb-2"
                >
                  Senha
                </label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 bg-[#F6F3EC]/10 border-[#8A8F78] text-[#F6F3EC] placeholder:text-[#B5AE99]"
                  required
                  minLength={6}
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full bg-[#F6F3EC] text-[#535C3D] hover:bg-[#F6F3EC]/90"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Verificando...
                  </span>
                ) : (
                  "Acessar Painel"
                )}
              </Button>
            </form>
          </div>
        </motion.div>
      </div>

      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="py-6 text-center"
      >
        <p className="text-xs text-[#B5AE99]">
          © 2026 Jornada de Transformação Interior · Área Administrativa
        </p>
      </motion.footer>
    </div>
  );
}
