/*
  ChinaMaal – store settings + product list.
  Edit this file to change prices, products, payment numbers and delivery rules.
  Put real photos in /assets/products/ and set `image` (e.g. "assets/products/earbuds.jpg").
  Products with no image show their illustration (`art`, from js/art.js) until you add a photo.
*/

window.SITE = {
  name: "ChinaMaal",
  currency: "৳",
  // Delivery charge (BDT). Orders at or above freeShippingOver get free delivery.
  shippingFee: 80,
  freeShippingOver: 1500,
  // Payment numbers shown to customers for bKash / Nagad.
  // PLACEHOLDER numbers: replace with your real merchant / personal numbers before going live.
  payment: {
    bkash: "01700-000000",
    nagad: "01800-000000",
    cardEnabled: true
  },
  phone: "01700-000000",
  supportHours: "Every day, 10am – 9pm"
};

window.CATEGORIES = ["All", "Electronics", "Fashion", "Home & Kitchen", "Accessories", "Toys"];

window.PRODUCTS = [
  // ---- Real products ----
  // PRICES BELOW ARE PLACEHOLDERS: set your real selling price (price) and the "before" price (oldPrice).
  {
    id: "p13",
    name: "Blue Mechanical Keyboard Switches (100 pcs)",
    category: "Electronics",
    price: 950,
    oldPrice: 1500,
    image: "assets/products/blue-switches-100.jpg",
    desc: "A pack of 100 clicky blue switches for mechanical keyboards. Clear plastic top with a cross (+) stem that fits most keycaps.",
    badges: ["100 pieces", "Clicky blue", "Cross (+) stem"]
  },
  {
    id: "p14",
    name: "Ronaldo 7 Keycap Keychain",
    category: "Accessories",
    price: 350,
    oldPrice: 600,
    image: "assets/products/ronaldo-keycap-keychain.jpg",
    desc: "A clicky keyboard-key keychain in red and green with Ronaldo 7. Press it for a satisfying click. Comes on a metal key ring.",
    badges: ["Clicky key", "Green glow", "Metal key ring"]
  },
  {
    id: "p15",
    name: "Catch the Longest Fish – Fishing Game for Kids",
    category: "Toys",
    price: 750,
    oldPrice: 1200,
    image: "assets/products/fishing-game.jpg",
    desc: "Catch the fish with the rod and stack them into the longest fish. A fun game for ages 3+ that builds hand-eye coordination, focus and patience. Great for playing together.",
    badges: ["Ages 3+", "Rod included", "Group play"]
  },

  // ---- Sample products (replace or delete) ----
  {
    id: "p1",
    name: "Wireless Earbuds with Charging Case",
    category: "Electronics",
    price: 650,
    oldPrice: 1200,
    image: "",
    art: "earbuds",
    desc: "Bluetooth 5.3 earbuds with a pocket charging case. Clear sound and a comfortable fit.",
    badges: ["Bluetooth 5.3", "Charging case", "7-day replacement"]
  },
  {
    id: "p2",
    name: "Smart Fitness Watch",
    category: "Electronics",
    price: 980,
    oldPrice: 2200,
    image: "",
    art: "watch",
    desc: "Track steps, heart rate and sleep. Works with most Android and iPhone models.",
    badges: ["Heart rate", "Step counter", "Waterproof"]
  },
  {
    id: "p3",
    name: "Mini Portable Projector",
    category: "Electronics",
    price: 3500,
    oldPrice: 5200,
    image: "",
    art: "projector",
    desc: "Compact home projector for movies and presentations. Connects by HDMI and USB.",
    badges: ["HDMI", "USB", "Home use"]
  },
  {
    id: "p4",
    name: "USB LED Desk Lamp with Touch Dimmer",
    category: "Home & Kitchen",
    price: 420,
    oldPrice: 750,
    image: "",
    art: "lamp",
    desc: "Three colour modes and touch brightness control. Good for study and work.",
    badges: ["3 colour modes", "Touch control"]
  },
  {
    id: "p5",
    name: "Portable Mini Blender",
    category: "Home & Kitchen",
    price: 890,
    oldPrice: 1500,
    image: "",
    art: "blender",
    desc: "Rechargeable blender for juice and shakes on the go. One-touch operation.",
    badges: ["Rechargeable", "One-touch"]
  },
  {
    id: "p6",
    name: "6-Piece Kitchen Knife Set",
    category: "Home & Kitchen",
    price: 950,
    oldPrice: 1600,
    image: "",
    art: "knives",
    desc: "Stainless steel knives with a wooden stand. Includes chef, bread and utility knives.",
    badges: ["6 pieces", "With stand"]
  },
  {
    id: "p7",
    name: "Men's Casual Sneakers",
    category: "Fashion",
    price: 1150,
    oldPrice: 2100,
    image: "",
    art: "sneaker",
    desc: "Lightweight everyday sneakers with soft soles. Available in several sizes.",
    badges: ["Lightweight", "Everyday wear"]
  },
  {
    id: "p8",
    name: "Women's Handbag",
    category: "Fashion",
    price: 760,
    oldPrice: 1300,
    image: "",
    art: "handbag",
    desc: "Stylish shoulder bag with zip closure and an inside pocket.",
    badges: ["Zip closure", "Inside pocket"]
  },
  {
    id: "p9",
    name: "Cotton T-Shirt Pack of 3",
    category: "Fashion",
    price: 599,
    oldPrice: 900,
    image: "",
    art: "tshirt",
    desc: "Soft 100% cotton round-neck t-shirts. Pack of three colours.",
    badges: ["100% cotton", "Pack of 3"]
  },
  {
    id: "p10",
    name: "Magnetic Car Phone Holder",
    category: "Accessories",
    price: 250,
    oldPrice: 450,
    image: "",
    art: "carholder",
    desc: "Strong magnetic mount for the dashboard or air vent. Fits all phone sizes.",
    badges: ["Magnetic", "Fits all phones"]
  },
  {
    id: "p11",
    name: "Adjustable Phone Stand",
    category: "Accessories",
    price: 180,
    oldPrice: 320,
    image: "",
    art: "phonestand",
    desc: "Foldable aluminium stand for phone and tablet. Adjustable angle.",
    badges: ["Foldable", "Adjustable"]
  },
  {
    id: "p12",
    name: "Rechargeable Hair Trimmer",
    category: "Accessories",
    price: 720,
    oldPrice: 1250,
    image: "",
    art: "trimmer",
    desc: "Cordless trimmer with stainless steel blades. Long battery life.",
    badges: ["Cordless", "Stainless blades"]
  }
];
