require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const e = require('cors');
const stripe = require('stripe')(process.env.STRIPE_KEY);

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB URI
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.otshaem.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    },
});

async function run() {
    try {

        const db = client.db("time2study");
        const sessionCollection = db.collection("sessions");
        const ordersCollection = db.collection("orders");
        const usersCollection = db.collection("users");
        const noteCollection = db.collection("notes")
        const reviewCollection = db.collection("reviews")
        const likeCollection = db.collection("likes")

        // ✅ Get all sessions
        app.get('/sessions-allget', async (req, res) => {
            try {
                const sessions = await sessionCollection.find().toArray();
                res.send(sessions);
            } catch (err) {
                console.error("Error fetching sessions:", err);
                res.status(500).send({ message: "Failed to fetch sessions" });
            }
        });

        app.get('/sessions-approved', async (req, res) => {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 10;
            const skip = (page - 1) * limit;

            try {
                const result = await sessionCollection
                    .find({ status: 'approved' })
                    .skip(skip)
                    .limit(limit)
                    .toArray();

                res.send(result);
            } catch (err) {
                res.status(500).send({ error: 'Failed to fetch sessions' });
            }
        });

        // get total count 
        app.get('/approvedsessioncount', async (req, res) => {
            try {
                const count = await sessionCollection.countDocuments({ status: 'approved' });
                res.send({ count });
            } catch (error) {
                console.error('Error fetching approved session count:', error);
                res.status(500).send({ error: 'Failed to fetch count' });
            }
        });

        // review 
        app.post('/reviews', async (req, res) => {
            const review = req.body;
            try {
                const result = await reviewCollection.insertOne(review);
                res.send(result);
            } catch (err) {
                res.status(500).send({ message: 'Failed to submit review' });
            }
        });

        // get review
        app.get('/reviews/:id', async (req, res) => {
            const sessionId = req.params.id;
            try {
                const reviews = await reviewCollection.find({ sessionId }).toArray();
                res.send(reviews);
            } catch (err) {
                res.status(500).send({ message: 'Failed to fetch reviews' });
            }
        });

        // POST like
        app.post('/likes', async (req, res) => {
            const { sessionId, email, status } = req.body;
            const alreadyLiked = await likeCollection.findOne({ sessionId, email });

            if (alreadyLiked) {
                return res.status(400).send({ message: 'Already liked' });
            }

            const result = await likeCollection.insertOne({ sessionId, email, status });
            res.send(result);
        });

        // GET like data
        app.get('/likes/:id', async (req, res) => {
            const sessionId = req.params.id;
            const likes = await likeCollection.find({ sessionId }).toArray();
            res.send({ total: likes.length, likes });
        });





        // ✅ Get session by ID
        app.get('/sesstion-byid/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await sessionCollection.findOne(query);
            res.send(result);
        });

        // statuse change session 
        app.patch('/sessions-status/:id', async (req, res) => {
            const id = req.params.id;
            const { status, fee } = req.body;

            // Validate the status
            if (!['approved', 'rejected', 'not-approved', 'pending'].includes(status)) {
                return res.status(400).send({ message: 'Invalid status value' });
            }

            try {
                // Build update object dynamically
                const updateFields = { status };

                // Only update fee if it's provided and is a number
                if (typeof fee === 'number' && fee >= 0) {
                    updateFields.fee = fee;
                }

                const result = await sessionCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $set: updateFields }
                );

                res.send(result);
            } catch (err) {
                res.status(500).send({
                    message: 'Failed to update status or fee',
                    error: err.message,
                });
            }
        });

        // ✅ Create Payment Intent (Stripe)
        app.post('/creat-payment-intent', async (req, res) => {
            try {
                const { sessionId } = req.body;

                const session = await sessionCollection.findOne({ _id: new ObjectId(sessionId) });
                if (!session) {
                    return res.status(404).send({ message: 'Session not found' });
                }

                const fee = parseFloat(session.fee);
                if (isNaN(fee)) {
                    return res.status(400).send({ message: 'Invalid fee in session data' });
                }

                const amount = Math.round(fee * 100); // convert to cents

                const { client_secret } = await stripe.paymentIntents.create({
                    amount,
                    currency: 'usd',
                    automatic_payment_methods: {
                        enabled: true,
                    },
                });


                res.send({ clientSecret: client_secret });

            } catch (error) {
                console.error("❌ Stripe Error:", error);
                res.status(500).send({ message: "Payment intent creation failed" });
            }
        });

        //save order data in order collection
        app.post('/order', async (req, res) => {
            const orderData = req.body;

            try {
                // Check if the same user already booked this session
                const existingOrder = await ordersCollection.findOne({
                    email: orderData.email,
                    sessionId: orderData.sessionId,
                });

                if (existingOrder) {
                    return res.send({ message: 'Order already exists', insertedId: null });
                }

                // Insert new booking
                const result = await ordersCollection.insertOne(orderData);
                res.send(result);
            } catch (err) {
                console.error('Error inserting order:', err);
                res.status(500).send({ message: 'Server error' });
            }
        });
        //save or update user info in db
        app.post('/user', async (req, res) => {
            const userData = req.body
            userData.role = 'student'
            userData.created_at = new Date().toISOString()
            userData.last_login = new Date().toISOString()

            const query = {
                email: userData?.email
            }

            const alreadyExists = await usersCollection.findOne(query)

            if (!!alreadyExists) {
                console.log('user update')
                const result = await usersCollection.updateOne(
                    query,
                    {
                        $set: {
                            last_login: new Date().toISOString(),
                        },
                    }
                );
                return res.send(result)
            }
            console.log('user create')
            console.log(!!alreadyExists)
            const result = await usersCollection.insertOne(userData)
            res.send(result)
        })
        // get user role 
        app.get('/user/role/:email', async (req, res) => {
            const email = req.params.email
            const result = await usersCollection.findOne({ email })
            res.send({ role: result?.role })
        })

        // note make 
        app.post('/create-note', async (req, res) => {
            console.log("✅ Request Body:", req.body); // Log incoming data

            try {
                const result = await noteCollection.insertOne(req.body);
                console.log("✅ MongoDB Insert Result:", result);
                res.status(200).send(result);
            } catch (error) {
                console.error("❌ Insert Error:", error);
                res.status(500).send({ message: "Failed to insert note", error });
            }
        });

        //  find note
        app.get('/get-notes', async (req, res) => {
            const email = req.query.email
            const query = { email: email }
            const result = await noteCollection.find(query).sort({ createdAt: -1 }).toArray()
            res.send(result)
        })

        // delete note
        app.delete('/materials-delete/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) }
            const result = await noteCollection.deleteOne(query)
            res.send(result)
        })

        // update note
        app.put('/update-note/:id', async (req, res) => {
            const id = req.params.id;
            const filter = { _id: new ObjectId(id) };
            const note = req.body;

            const updateDoc = {
                $set: note,
            };

            try {
                const result = await noteCollection.updateOne(filter, updateDoc);
                res.send(result);
            } catch (err) {
                res.status(500).send({ message: 'Update failed' });
            }
        });


        // find session not use 
        app.get('/find-session', async (req, res) => {
            const sessionId = req.query.sessionId; // ?sessionId=6873d0b3385031c1f48b8f7e

            try {
                const query = { sessionId: sessionId }; // string হিসেবে খুঁজছে
                const result = await paymentCollection.findOne(query);

                if (result) {
                    res.send(result);
                } else {
                    res.status(404).send({ message: 'Session not found' });
                }
            } catch (error) {
                console.error('Error finding session:', error);
                res.status(500).send({ message: 'Server Error' });
            }
        });

        // for try {get history payment with email} not use
        app.get('/my-session', async (req, res) => {
            const email = req.query.email;

            if (!email) {
                return res.status(400).send({ message: 'Email is required' });
            }

            try {
                const orders = await sessionCollection.find({ email }).toArray();

                if (orders.length === 0) {
                    return res.status(404).send({ message: 'No orders found for this email' });
                }

                res.send(orders);
            } catch (error) {
                console.error('Error fetching orders:', error);
                res.status(500).send({ message: 'Server Error' });
            }
        });

        // for upload materials
        app.put('/upload/:id', async (req, res) => {
            const id = req.params.id;
            const { material, message, images } = req.body;

            try {
                const result = await sessionCollection.updateOne(
                    { _id: new ObjectId(id) },
                    {
                        $set: {
                            material,
                            message,
                            images, // this is the image URL
                            uploadedAt: new Date()
                        }
                    },
                    { upsert: true }
                );

                res.send({ success: true, result });
            } catch (error) {
                console.error('Upload error:', error);
                res.status(500).send({ success: false, message: 'Failed to upload material' });
            }
        });

        // admin delete materials
        app.patch('/materials-remove/:id', async (req, res) => {
            const id = req.params.id;

            try {
                const result = await sessionCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $unset: { material: "", message: "", uploadedAt: "" } } // ফিল্ডগুলো মুছে ফেলুন
                );

                if (result.modifiedCount > 0) {
                    res.send({ success: true });
                } else {
                    res.status(404).send({ success: false, message: 'Material not found' });
                }
            } catch (error) {
                console.error('Material remove error:', error);
                res.status(500).send({ success: false, message: 'Server error' });
            }
        });

        // admin session delete 
        app.delete('/adminsession/:id', async (req, res) => {
            const id = req.params.id
            const query = { _id: new ObjectId(id) }
            const result = await sessionCollection.deleteOne(query)
            res.send(result)
        })
        // admin update session 
        app.patch('/adminsession/:id', async (req, res) => {
            const id = req.params.id;
            const updateDoc = {
                $set: req.body,
            };

            const result = await sessionCollection.updateOne(
                { _id: new ObjectId(id) },
                updateDoc
            );

            res.send(result);
        });


        // get all user
        app.get('/all-userss', async (req, res) => {
            const adminEmail = req.query.adminEmail;

            try {
                const result = await usersCollection
                    .find({ email: { $ne: adminEmail } })
                    .toArray();

                res.send(result);
            } catch (error) {
                console.error(error);
                res.status(500).send({ message: 'Server Error' });
            }
        });

        // get all user + search 
        app.get('/all-users', async (req, res) => {
            const adminEmail = req.query.adminEmail;
            const search = req.query.search || "";

            try {
                if (!adminEmail) {
                    return res.status(403).send({ message: "Unauthorized access" });
                }

                const query = {
                    $and: [
                        {
                            $or: [
                                { name: { $regex: search, $options: 'i' } },
                                { email: { $regex: search, $options: 'i' } }
                            ]
                        },
                        {
                            email: { $ne: adminEmail } // ✅ admin email exclude
                        }
                    ]
                };

                const users = await usersCollection.find(query).toArray();
                res.send(users);

            } catch (err) {
                console.error("Error fetching users:", err);
                res.status(500).send({ message: "Server Error", error: err.message });
            }
        });


        // update role
        app.patch('/users/:id', async (req, res) => {
            const userId = req.params.id;
            const { role } = req.body;

            if (!role) {
                return res.status(400).send({ message: 'Role is required' });
            }

            try {
                const result = await usersCollection.updateOne(
                    { _id: new ObjectId(userId) },
                    { $set: { role, status: 'verified' } } // ✅ both inside $set
                );

                res.send(result); // result.modifiedCount, etc.
            } catch (err) {
                console.error(err);
                res.status(500).send({ message: 'Update failed' });
            }
        });

        // reject
        // Reject tutor request
        app.patch('/reject-request/:id', async (req, res) => {
            const id = req.params.id;
            const { message } = req.body;

            try {
                const result = await usersCollection.updateOne(
                    { _id: new ObjectId(id) },
                    {
                        $set: {
                            status: 'rejected',
                            rejectionNote: message || 'Request was rejected by admin.',
                        },
                    }
                );

                res.send(result);
            } catch (error) {
                console.error('Reject Error:', error);
                res.status(500).send({ message: 'Reject failed' });
            }
        });
        //apvove
        app.patch('/users-aproved/:id', async (req, res) => {
            const userId = req.params.id;
            const { role, status } = req.body;

            try {
                const result = await usersCollection.updateOne(
                    { _id: new ObjectId(userId) },
                    { $set: { role, status } }
                );

                res.send(result);
            } catch (error) {
                console.error(error);
                res.status(500).send({ message: "Update failed" });
            }
        });



        // become tutor
        app.patch('/become-tutor/:email', async (req, res) => {
            const userEmail = req.params.email;
            const formData = req.body;

            try {
                const result = await usersCollection.updateOne(
                    { email: userEmail }, // Filter by email
                    {
                        $set: {
                            status: 'requested',
                            age: formData.age,
                            subjects: formData.subjects,
                            hasExperience: formData.hasExperience,

                            professionalNote: formData.professionalNote
                        }
                    }
                );

                res.send(result);
            } catch (err) {
                console.error(err);
                res.status(500).send({ message: 'Update failed' });
            }
        });



        // 
        app.get('/upload/:id', async (req, res) => {
            const id = req.params.id;
            const result = await sessionCollection.findOne({ _id: new ObjectId(id) });
            res.send(result);
        });

        // get my order sesstion
        // My session details API route
        app.get('/my-session-details', async (req, res) => {
            // ইউজার ইমেইল query parameter থেকে নিচ্ছে
            const email = req.query.email;

            // যদি ইমেইল না থাকে, তাহলে error রিটার্ন করবে
            if (!email) {
                return res.status(400).send({ message: 'Email is required' });
            }

            try {
                // ১. ordersCollection থেকে ঐ ইমেইলের সব অর্ডার ডেটা বের করা হচ্ছে
                const orders = await ordersCollection.find({ email }).toArray();

                // ২. যদি কোনো অর্ডার না মেলে, তাহলে 404 রেসপন্স দিবে
                if (orders.length === 0) {
                    return res.status(404).send({ message: 'No orders found for this email' });
                }

                // ৩. অর্ডার গুলো থেকে শুধু sessionId গুলো আলাদা করা হচ্ছে
                const sessionIds = orders.map(order => order.sessionId);

                // ৪. sessionId গুলো ব্যবহার করে sessionCollection থেকে সংশ্লিষ্ট session ডেটা আনা হচ্ছে
                const sessions = await sessionCollection.find({
                    // MongoDB এর _id ফিল্ডগুলো সব ObjectId হওয়ায় map করে ObjectId বানানো হচ্ছে
                    _id: { $in: sessionIds.map(id => new ObjectId(id)) }
                }).toArray();

                // ৫. ফাইনালি, সব session details ক্লায়েন্টে পাঠানো হচ্ছে
                res.send(sessions);

            } catch (error) {
                // যদি কোনো error হয়, তাহলে সেটা কনসোলে দেখায় এবং 500 error রিটার্ন করে
                console.error('Error fetching sessions:', error);
                res.status(500).send({ message: 'Server Error' });
            }
        });

        // সার্ভার লিসেন করছে নির্ধারিত পোর্টে (যেমন: 5000)
        app.listen(port, () => {
            console.log(`Server running on http://localhost:${port}`);
        });



        // ✅ Add a session
        app.post('/sessions-add', async (req, res) => {
            const userData = req.body;
            console.log("📥 Received new session:", userData);
            const result = await sessionCollection.insertOne(userData);
            res.send(result);
        });


    } catch (err) {
        console.error("❌ MongoDB Error:", err);
    }
}

run();

// Root
app.get('/', (req, res) => {
    res.send("✅ Server is running: Assignment 12");
});

// Listen
app.listen(port, () => {
    console.log(`🚀 Server listening on port ${port}`);
});
