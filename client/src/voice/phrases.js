// Spoken when the server sends no reply of its own. Other languages show the English text and stay silent.
const PHRASES = {
  en: {
    done: "Done. What would you like to do next?",
    blocked: "I could not finish that. What should I do instead?",
    error: "Something went wrong. Would you like to try again?",
    limit: "I ran out of steps before finishing. What should I do next?",
  },
  hi: {
    done: "हो गया। अब आगे क्या करना है?",
    blocked: "मैं यह पूरा नहीं कर पाया। अब क्या करना चाहेंगे?",
    error: "कुछ गड़बड़ हो गई। क्या आप फिर से कोशिश करना चाहेंगे?",
    limit: "काम पूरा होने से पहले मेरे स्टेप्स खत्म हो गए। अब क्या करूँ?",
  },
};

export function phrase(status, lang) {
  const own = PHRASES[lang.toLowerCase().split("-")[0]];
  const name = status in PHRASES.en ? status : "limit"; // "stopped after N steps"
  return { text: (own || PHRASES.en)[name], speakable: !!own };
}
