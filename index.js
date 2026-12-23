const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion } = require('mongodb');
const { requireUser, requireAdmin } = require('./auth');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.lf6hgoi.mongodb.net/?retryWrites=true&w=majority`;

const client = new MongoClient(uri, { serverApi: ServerApiVersion.v1 });

// Copies only the expected text fields from a request body.
const pick = (body, fields) => Object.fromEntries(
    fields.filter(f => ['string', 'number'].includes(typeof body?.[f])).map(f => [f, body[f]])
);

// Passes database errors to Express instead of crashing the server.
const handle = fn => (req, res, next) => fn(req, res).catch(next);

// Older accounts still have a stored password, so it is never sent out.
const noPassword = { projection: { password: 0 } };

async function run() {
    await client.connect();
    const servicesCollection = client.db('E_commerceServer').collection('services');
    const bookingCollection = client.db('E_commerceServer').collection('bookings');
    const asCollection = client.db('E_commerceServer').collection('as');

    app.get('/allusers', requireUser, requireAdmin, handle(async (req, res) => {
        const allusers = await asCollection.find({}, noPassword).toArray();
        res.send(allusers);
    }));//showing all users

    app.get('/as', requireUser, handle(async (req, res) => {
        const account = await asCollection.find({ email: req.userEmail }, noPassword).toArray();
        res.send(account);
    }));//for account

    app.get('/service', handle(async (req, res) => {
        const services = await servicesCollection.find({}).toArray();
        res.send(services);
    }));//for showing new items in cartpage

    app.put('/update/:email', requireUser, requireAdmin, handle(async (req, res) => {
        const filter = { email: req.params.email };
        const result = await asCollection.updateOne(filter, { $set: { isAdmin: "true" } });
        res.send({ success: result.matchedCount > 0 });
    }));//marking one user as admin

    app.post('/uploadItems', requireUser, handle(async (req, res) => {
        const item = {
            ...pick(req.body, ['date', 'sellerName', 'cardtittle', 'phone', 'des', 'item_number', 'img']),
            SellerEmail: req.userEmail,
        };
        const result = await servicesCollection.insertOne(item);
        res.send({ success: true, result });
    }));

    app.get('/booking', requireUser, handle(async (req, res) => {
        const bookings = await bookingCollection.find({ customerEmail: req.userEmail }).toArray();
        res.send(bookings);
    }));//for finding one cart

    app.post('/booking', requireUser, handle(async (req, res) => {
        const booking = {
            ...pick(req.body, ['bookingID', 'bookingName', 'bookingNumber', 'date', 'customerName', 'phone', 'location', 'bookingAmount', 'bookingImg']),
            customerEmail: req.userEmail,
        };
        const query = { bookingName: booking.bookingName, date: booking.date, customerEmail: req.userEmail };
        const exists = await bookingCollection.findOne(query);
        if (exists) {
            return res.send({ success: false, booking: exists });
        }
        const result = await bookingCollection.insertOne(booking);
        res.send({ success: true, result });
    }));//for booking items

    app.post('/as', requireUser, handle(async (req, res) => {
        const exists = await asCollection.findOne({ email: req.userEmail }, noPassword);
        if (exists) {
            return res.send({ success: false });
        }
        const account = {
            ...pick(req.body, ['userID', 'name', 'location']),
            email: req.userEmail,
            isAdmin: "false",
        };
        const result = await asCollection.insertOne(account);
        res.send({ success: true, result });
    }));//for inserting new users
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send('Hello World!')
})

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
})
