import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import jordanaLogin from "@/assets/alma-leve/jordana-login.jpg";
import { BRAND_NAME } from "@/lib/brand";

const emailSchema = z.string().email("Digite um e-mail válido");
const passwordSchema = z.string().min(6, "A senha deve ter pelo menos 6 caracteres");

export default function Login() {
  const navigate = useNavigate();
  const { user, signInWithPassword, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = `Entrar | ${BRAND_NAME}`;
    return () => {
      document.title = previous;
    };
  }, []);

  // Redireciona para área de membros se já estiver logado
  useEffect(() => {
    if (user) {
      navigate("/membros/app", { replace: true });
    }
  }, [user, navigate]);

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
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="member-shell min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="member-shell al-auth">
      {/* Foto da Jordana */}
      <motion.aside
        className="al-auth-photo"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9 }}
      >
        <motion.img
          src={jordanaLogin}
          alt="Jordana Cantarelli sorrindo"
          initial={{ scale: 1.06 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
        />
        <div className="absolute inset-x-0 bottom-0 z-10 hidden p-10 pb-12 min-[900px]:block">
          <p className="al-wordmark text-5xl text-[hsl(39_35%_95%)]">
            Alma <em className="text-[hsl(41_67%_66%)]">Leve</em>
          </p>
          <p className="mt-3 max-w-sm text-base leading-relaxed text-[hsl(220_22%_86%)]">
            Um lugar para respirar, refletir e caminhar no seu tempo, com a Jordana ao seu lado.
          </p>
        </div>
      </motion.aside>

      {/* Acesso */}
      <div className="al-auth-panel">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="al-auth-card"
        >
          <div className="mb-6 text-center min-[900px]:text-left">
            <p className="al-wordmark text-3xl text-foreground min-[900px]:hidden">
              Alma <em>Leve</em>
            </p>
            <span className="al-auth-kicker mt-3 min-[900px]:mt-0">Área da aluna</span>
            <h1 className="mt-2 text-2xl font-semibold text-foreground">
              Que bom ter você aqui
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Entre com o e-mail que você usou na compra.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-foreground">
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 rounded-xl bg-background/60 pl-11"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold text-foreground">
                Senha
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 rounded-xl bg-background/60 pl-11 pr-12"
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition hover:text-foreground"
                  aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <a
                href="/membros/reset-password"
                className="text-sm font-semibold text-[hsl(var(--al-gold-text))] underline-offset-4 hover:underline"
              >
                Esqueci minha senha
              </a>
            </div>

            <button type="submit" className="al-auth-button" disabled={isSubmitting}>
              {isSubmitting ? (
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
                  Aguarde...
                </span>
              ) : (
                <span className="relative z-10">Entrar</span>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
            O acesso é liberado após a compra. Se você já comprou, entre com o e-mail da compra.
          </p>
        </motion.div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          © 2026 Jordana Cantarelli · {BRAND_NAME}
        </p>
      </div>
    </div>
  );
}
