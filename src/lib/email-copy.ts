export const emailCopy = {
  en: {
    subject: "Your secure sign-in link to Suomihaku",
    heading: "Welcome to Suomihaku.",
    intro: "Use your secure link to sign in to Suomihaku.",
    action: "Continue to Suomihaku",
    expiry: "This link works once and expires in 15 minutes.",
    security: "Never share this link.",
    fallback: "Button not working? Copy this entire link into your browser:",
    ignore:
      "If you did not request this email, you can safely ignore it. Your account will not be accessed unless the link is confirmed.",
    tagline: "Independent guidance for life in Finland.",
    automated:
      "This is an automated sign-in email, not a subscription or promotion.",
  },
  fi: {
    subject: "Turvallinen kirjautumislinkkisi Suomihakuun",
    heading: "Tervetuloa Suomihakuun.",
    intro: "Kirjaudu Suomihakuun turvallisella linkilläsi.",
    action: "Jatka Suomihakuun",
    expiry: "Linkki toimii kerran ja vanhenee 15 minuutissa.",
    security: "Älä jaa tätä linkkiä muille.",
    fallback: "Eikö painike toimi? Kopioi koko linkki selaimeesi:",
    ignore:
      "Jos et pyytänyt tätä viestiä, voit jättää sen huomiotta. Tilillesi ei kirjauduta ilman linkin vahvistamista.",
    tagline: "Riippumatonta tietoa elämästä Suomessa.",
    automated: "Tämä on automaattinen kirjautumisviesti, ei tilaus tai mainos.",
  },
  sv: {
    subject: "Din säkra inloggningslänk till Suomihaku",
    heading: "Välkommen till Suomihaku.",
    intro: "Använd din säkra länk för att logga in på Suomihaku.",
    action: "Fortsätt till Suomihaku",
    expiry: "Länken fungerar en gång och går ut om 15 minuter.",
    security: "Dela aldrig den här länken med någon.",
    fallback: "Fungerar inte knappen? Kopiera hela länken till din webbläsare:",
    ignore:
      "Om du inte begärde det här mejlet kan du ignorera det. Ingen kan logga in på ditt konto utan att bekräfta länken.",
    tagline: "Oberoende vägledning om livet i Finland.",
    automated:
      "Detta är ett automatiskt inloggningsmejl, inte en prenumeration eller reklam.",
  },
  ru: {
    subject: "Ваша безопасная ссылка для входа в Suomihaku",
    heading: "Добро пожаловать в Suomihaku.",
    intro: "Войдите в Suomihaku по вашей безопасной ссылке.",
    action: "Перейти в Suomihaku",
    expiry: "Ссылка действует один раз и истекает через 15 минут.",
    security: "Никому не передавайте эту ссылку.",
    fallback: "Кнопка не работает? Скопируйте всю ссылку в браузер:",
    ignore:
      "Если вы не запрашивали это письмо, просто проигнорируйте его. Вход в вашу учётную запись невозможен без подтверждения ссылки.",
    tagline: "Независимая информация о жизни в Финляндии.",
    automated:
      "Это автоматическое письмо для входа, а не подписка или реклама.",
  },
} as const;
