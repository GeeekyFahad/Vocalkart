import express from "express";
import cors from "cors";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, setDoc, getDoc } from "firebase/firestore";

const app = express();
app.use(cors());
app.use(express.json());

// ✅ Firebase config (from your Firebase console)
const firebaseConfig = {
  apiKey: "AIzaSyDqdC7C-IUsOFWA1Q9bqRXvNJYilmL3B-0",
  authDomain: "vocalkart-5d0f8.firebaseapp.com",
  projectId: "vocalkart-5d0f8",
  storageBucket: "vocalkart-5d0f8.appspot.com",   // ⚠️ must end with .appspot.com
  messagingSenderId: "805411866663",
  appId: "1:805411866663:web:1e8b4a99424bfb5400e602",
  measurementId: "G-393PKW20L8"
};

// ✅ Initialize Firebase app + Firestore (only once)
const fbApp = initializeApp(firebaseConfig);
const db = getFirestore(fbApp);

// ======================== API Routes ========================

// Root check
app.get("/", (req, res) => {
  res.send("Vocalkart backend is running!");
});

// 📦 Get all products
// app.get("/products", async (req, res) => {
//   try {
//     const snap = await getDocs(collection(db, "products"));
//     const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
//     res.json(items);
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });

app.get("/products", async (req, res) => {
  try {
    const snap = await getDocs(collection(db, "products"));
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});



// 🛒 Get user cart
app.get("/cart/:userId", async (req, res) => {
  try {
    const docRef = doc(db, "carts", req.params.userId);
    const snap = await getDoc(docRef);
    res.json(snap.exists() ? snap.data() : { items: [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ➕ Add to cart + suggestions
// app.post("/cart/add", async (req, res) => {
//   try {
//     const { userId, productId, qty } = req.body;
//     console.log("👉 Request body:", req.body); // 🔍 log incoming data

//     // Get cart
//     const cartRef = doc(db, "carts", userId);
//     const snap = await getDoc(cartRef);
//     let items = snap.exists() ? snap.data().items || [] : [];

//     console.log("👉 Existing items before update:", items);

//     // Update cart
//     const existing = items.find(i => i.productId === productId);
//     if (existing) {
//       existing.qty += qty;
//     } else {
//       items.push({ productId, qty });
//     }
//     await setDoc(cartRef, { items });

//     console.log("👉 Items after update:", items);

//     // 🔹 Fetch suggestions for this product
//     let suggestedItems = [];
//     const prodRef = doc(db, "products", productId);
//     const prodSnap = await getDoc(prodRef);

//     if (prodSnap.exists()) {
//       console.log("👉 Product found:", prodSnap.data());
//     } else {
//       console.log("❌ Product not found in Firestore:", productId);
//     }

//     if (prodSnap.exists() && prodSnap.data().suggestions) {
//       const relatedIds = prodSnap.data().suggestions;

//       const all = await Promise.all(
//         relatedIds.map(async (id) => {
//           const sRef = doc(db, "products", id);
//           const sSnap = await getDoc(sRef);
//           return sSnap.exists()
//             ? { id: sSnap.id, ...sSnap.data() }
//             : null;
//         })
//       );

//       suggestedItems = all.filter(Boolean);
//     }

//     // ✅ Return both cart and suggestions
//     res.json({ success: true, items, suggestedItems });
//   } catch (err) {
//     console.error("❌ Error in /cart/add:", err);
//     res.status(500).json({ error: err.message });
//   }
// });

app.post("/cart/add", async (req, res) => {
  try {
    const { userId, productId, qty = 1 } = req.body;

    // 1️⃣ Get user cart
    const cartRef = doc(db, "carts", userId);
    const snap = await getDoc(cartRef);
    let items = snap.exists() ? snap.data().items || [] : [];

    // 2️⃣ Update cart
    const existing = items.find(i => i.productId === productId);
    if (existing) {
      existing.qty += qty;
    } else {
      items.push({ productId, qty });
    }
    await setDoc(cartRef, { items });

    // 3️⃣ Fetch product details
    const prodRef = doc(db, "products", productId);
    const prodSnap = await getDoc(prodRef);

    if (!prodSnap.exists()) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    // 4️⃣ Out-of-stock check
    if (prodSnap.data().stock === 0) {
      let substituteItems = [];
      if (prodSnap.data()?.substitutes) {
        const all = await Promise.all(
          prodSnap.data().substitutes.map(async id => {
            const sRef = doc(db, "products", id);
            const sSnap = await getDoc(sRef);
            return sSnap.exists() ? { id: sSnap.id, ...sSnap.data() } : null;
          })
        );
        substituteItems = all.filter(Boolean);
      }
      return res.json({ success: false, message: "Out of stock", substitutes: substituteItems });
    }

    // 5️⃣ Suggestions
    let suggestedItems = [];
    if (prodSnap.data().suggestions) {
      const all = await Promise.all(
        prodSnap.data().suggestions.map(async id => {
          const sRef = doc(db, "products", id);
          const sSnap = await getDoc(sRef);
          return sSnap.exists() ? { id: sSnap.id, ...sSnap.data() } : null;
        })
      );
      suggestedItems = all.filter(Boolean);
    }

    // 6️⃣ Respond back
    res.json({ success: true, items, suggestedItems });

  } catch (err) {
    console.error("❌ Error in /cart/add:", err);
    res.status(500).json({ error: err.message });
  }
});






// ➖ Remove from cart
app.post("/cart/remove", async (req, res) => {
  try {
    const { userId, productId } = req.body; 

    const docRef = doc(db, "carts", userId);
    const snap = await getDoc(docRef);
    let items = snap.exists() ? snap.data().items : [];

    // Find product in cart
    const existing = items.find(i => i.productId === productId);

    if (existing) {
      if (existing.qty > 1) {
        existing.qty -= 1; // ✅ always decrement by 1
      } else {
        // ✅ remove completely if qty becomes 0
        items = items.filter(i => i.productId !== productId);
      }
    }

    await setDoc(docRef, { items });
    res.json({ success: true, items });
  } catch (err) {
    console.error("❌ Error in /cart/remove:", err.message);
    res.status(500).json({ error: err.message });
  }
});




// ======================== Start Server ========================
app.listen(5000, () => console.log("✅ Backend running on http://localhost:5000"));
