export const SCENES = [
  {
    id: "signup",
    label: "Sign up",
    prompts: [
      "Sign up as Asha, asha@example.com, plan Pro, accept the terms and submit",
      "Fill the form with fake test data for a Team plan, but don't submit it",
      "Go to the shop and add a wall clock to the cart",
    ],
    hindi: [
      "आशा के नाम से साइन अप करो, प्लान प्रो रखो",
      "फॉर्म में टेस्ट डेटा भर दो, लेकिन सबमिट मत करना",
      "शॉप में जाकर वॉल क्लॉक कार्ट में डालो",
    ],
  },
  {
    id: "shop",
    label: "Shop",
    prompts: [
      "Add the cheapest mug and the desk lamp to the cart, then place the order",
      "Show only stationery and add everything under $10 to the cart",
      "Scroll down the list and add the fountain pen and the clay vase to the cart",
    ],
    hindi: [
      "सबसे सस्ता मग और डेस्क लैंप कार्ट में डालो, फिर ऑर्डर कर दो",
      "सिर्फ स्टेशनरी दिखाओ",
      "फाउंटेन पेन और क्ले वास कार्ट में डालो",
    ],
  },
  {
    id: "settings",
    label: "Settings",
    prompts: [
      "Turn off marketing emails, set the language to Hindi and save",
      "Switch to the dark theme, turn on two-step sign-in and save",
      "Turn every email off, choose the system theme and save",
    ],
    hindi: [
      "मार्केटिंग ईमेल बंद करो और सेव कर दो",
      "डार्क थीम लगाओ और सेव कर दो",
      "भाषा हिंदी कर दो और सेव करो",
    ],
  },
];

export const PRODUCTS = [
  { id: "mug-stone", name: "Stoneware mug", category: "Kitchen", price: 14 },
  { id: "mug-enamel", name: "Enamel camp mug", category: "Kitchen", price: 9 },
  { id: "kettle", name: "Pour-over kettle", category: "Kitchen", price: 46 },
  { id: "lamp", name: "Desk lamp", category: "Home", price: 38 },
  { id: "throw", name: "Wool throw", category: "Home", price: 64 },
  { id: "notebook", name: "Dotted notebook", category: "Stationery", price: 8 },
  { id: "pens", name: "Gel pens, set of 5", category: "Stationery", price: 6 },
  { id: "planner", name: "Weekly planner", category: "Stationery", price: 18 },
  { id: "board", name: "Oak serving board", category: "Kitchen", price: 32 },
  { id: "grinder", name: "Hand coffee grinder", category: "Kitchen", price: 54 },
  { id: "candle", name: "Cedar candle", category: "Home", price: 22 },
  { id: "clock", name: "Wall clock", category: "Home", price: 41 },
  { id: "vase", name: "Clay vase", category: "Home", price: 27 },
  { id: "tape", name: "Washi tape", category: "Stationery", price: 5 },
  { id: "cards", name: "Letterpress cards", category: "Stationery", price: 16 },
  { id: "fountain", name: "Fountain pen", category: "Stationery", price: 29 },
];
