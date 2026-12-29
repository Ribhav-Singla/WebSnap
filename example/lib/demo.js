export const SCENES = [
  {
    id: "signup",
    label: "Sign up",
    prompts: [
      "Sign up as Asha, asha@example.com, plan Pro, accept the terms and submit",
      "Fill the form with fake test data for a Team plan, but don't submit it",
    ],
  },
  {
    id: "shop",
    label: "Shop",
    prompts: [
      "Add the cheapest mug and the desk lamp to the cart, then place the order",
      "Show only stationery and add everything under $10 to the cart",
    ],
  },
  {
    id: "settings",
    label: "Settings",
    prompts: [
      "Turn off marketing emails, set the language to Hindi and save",
      "Switch to the dark theme, turn on two-step sign-in and save",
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
];
