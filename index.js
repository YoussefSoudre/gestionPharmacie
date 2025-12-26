import express from 'express';
import mongoose from 'mongoose';
import bodyParser from 'body-parser';
import { createServer } from 'http';
import cors from 'cors';
//import routes from './src/routes/crmRoutes';
import routes from './src/routes/routeRegister';
import { demarrerSystemeAlertes } from './src/controllers/alerteController.js';
import notificationService from './src/services/notificationService.js';

const app = express();
const httpServer = createServer(app);
const PORT = 3000;

// Configuration CORS
app.use(cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true
}));

// mongoose connection avec configuration avancée pour Compass
mongoose.Promise = global.Promise;
mongoose.connect('mongodb://localhost:27017/pharmacy_management_db', {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
})
.then(() => {
    console.log('✅ Connexion MongoDB établie - Accessible via Compass sur mongodb://localhost:27017/pharmacy_management_db');
})
.catch((error) => {
    console.error('❌ Erreur de connexion MongoDB:', error);
});

// bodyparser setup
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    next();
});

routes(app);

// serving static files
app.use(express.static('public'));

app.get('/', (req, res) =>
    res.send(`Node and express server is running on port ${PORT}`)
);

// Initialiser le service de notifications WebSocket
notificationService.initialize(httpServer);

httpServer.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur le port ${PORT}`);
    console.log(`📊 Interface Swagger disponible sur http://localhost:${PORT}/api-docs`);
    console.log(`🔌 WebSocket activé pour les notifications temps réel`);
    console.log(`🗄️  MongoDB Compass: mongodb://localhost:27017/pharmacy_management_db`);
    
    // Démarrer le système d'alertes automatiques
    demarrerSystemeAlertes();
    
    // Test de notification après démarrage
    setTimeout(() => {
        notificationService.notifyAll('server_ready', {
            message: 'Serveur de gestion de pharmacie démarré avec succès',
            features: ['WebSocket', 'MongoDB', 'API REST', 'Swagger Documentation']
        });
    }, 2000);
});