import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import Utilisateur from '../models/utilisateurModel.js';
import Notification from '../models/notificationModel.js';

class NotificationService {
    constructor() {
        this.io = null;
        this.connectedUsers = new Map();
        this.rooms = {
            ADMIN: 'admin_room',
            PHARMACIEN: 'pharmacien_room',
            CLIENT: 'client_room',
            FOURNISSEUR: 'fournisseur_room',
            GLOBAL: 'global_notifications'
        };
    }

    // Initialiser Socket.IO avec le serveur HTTP
    initialize(httpServer) {
        this.io = new Server(httpServer, {
            cors: {
                origin: "*",
                methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
                credentials: true
            },
            transports: ['websocket', 'polling']
        });

        this.setupAuthentication();
        this.setupEventHandlers();
        this.setupHeartbeat();

        console.log('🔌 Service de notifications WebSocket initialisé');
        return this.io;
    }

    // Configuration de l'authentification WebSocket
    setupAuthentication() {
        this.io.use(async (socket, next) => {
            try {
                const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
                
                if (!token) {
                    return next(new Error('Token d\'authentification requis'));
                }

                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'pharmacy_secret_key');
                const utilisateur = await Utilisateur.findById(decoded.id).select('-mot_de_passe');

                if (!utilisateur || utilisateur.statut !== 'actif') {
                    return next(new Error('Utilisateur non autorisé'));
                }

                socket.userId = utilisateur._id.toString();
                socket.userRole = utilisateur.role;
                socket.userInfo = {
                    id: utilisateur._id,
                    nom: utilisateur.nom,
                    email: utilisateur.email,
                    role: utilisateur.role
                };

                next();
            } catch (error) {
                next(new Error('Token invalide'));
            }
        });
    }

    // Configuration des gestionnaires d'événements
    setupEventHandlers() {
        this.io.on('connection', (socket) => {
            console.log(`👤 Utilisateur connecté: ${socket.userInfo.nom} (${socket.userInfo.role})`);
            
            // Enregistrer l'utilisateur connecté
            this.connectedUsers.set(socket.userId, {
                socketId: socket.id,
                userInfo: socket.userInfo,
                connectedAt: new Date(),
                lastActivity: new Date()
            });

            // Joindre aux rooms appropriées
            this.joinUserRooms(socket);

            // Envoyer les notifications en attente
            this.sendPendingNotifications(socket);

            // Gestionnaires d'événements personnalisés
            this.setupCustomEventHandlers(socket);

            // Gestion de la déconnexion
            socket.on('disconnect', () => {
                console.log(`👋 Utilisateur déconnecté: ${socket.userInfo.nom}`);
                this.connectedUsers.delete(socket.userId);
                
                // Notifier les admins de la déconnexion
                this.notifyAdmins('user_disconnected', {
                    user: socket.userInfo,
                    disconnectedAt: new Date()
                });
            });

            // Mise à jour de l'activité
            socket.on('user_activity', () => {
                const user = this.connectedUsers.get(socket.userId);
                if (user) {
                    user.lastActivity = new Date();
                }
            });
        });
    }

    // Joindre l'utilisateur aux rooms appropriées
    joinUserRooms(socket) {
        // Room globale
        socket.join(this.rooms.GLOBAL);
        
        // Room spécifique au rôle
        switch (socket.userRole) {
            case 'admin':
                socket.join(this.rooms.ADMIN);
                break;
            case 'pharmacien':
                socket.join(this.rooms.PHARMACIEN);
                break;
            case 'client':
                socket.join(this.rooms.CLIENT);
                break;
            case 'fournisseur':
                socket.join(this.rooms.FOURNISSEUR);
                break;
        }

        // Room personnelle pour notifications privées
        socket.join(`user_${socket.userId}`);
    }

    // Gestionnaires d'événements personnalisés
    setupCustomEventHandlers(socket) {
        // Demande de statut en ligne des utilisateurs
        socket.on('get_online_users', () => {
            if (socket.userRole === 'admin') {
                const onlineUsers = Array.from(this.connectedUsers.values()).map(user => ({
                    ...user.userInfo,
                    connectedAt: user.connectedAt,
                    lastActivity: user.lastActivity
                }));
                socket.emit('online_users', onlineUsers);
            }
        });

        // Rejoindre une room spécifique (ex: pharmacie)
        socket.on('join_room', (roomName) => {
            if (this.isAuthorizedToJoinRoom(socket, roomName)) {
                socket.join(roomName);
                socket.emit('room_joined', roomName);
            }
        });

        // Quitter une room
        socket.on('leave_room', (roomName) => {
            socket.leave(roomName);
            socket.emit('room_left', roomName);
        });

        // Marquer une notification comme lue
        socket.on('mark_notification_read', (notificationId) => {
            this.markNotificationAsRead(socket.userId, notificationId);
        });
    }

    // Vérifier l'autorisation pour rejoindre une room
    isAuthorizedToJoinRoom(socket, roomName) {
        // Les admins peuvent rejoindre toutes les rooms
        if (socket.userRole === 'admin') return true;
        
        // Les pharmaciens peuvent rejoindre les rooms de leur pharmacie
        if (socket.userRole === 'pharmacien' && roomName.startsWith('pharmacie_')) {
            return true; // Ici on pourrait vérifier si le pharmacien appartient à cette pharmacie
        }
        
        return false;
    }

    // Configuration du heartbeat pour maintenir les connexions
    setupHeartbeat() {
        setInterval(() => {
            this.io.emit('heartbeat', { timestamp: new Date() });
            
            // Nettoyer les utilisateurs inactifs
            const now = new Date();
            for (const [userId, user] of this.connectedUsers.entries()) {
                if (now - user.lastActivity > 5 * 60 * 1000) { // 5 minutes d'inactivité
                    this.connectedUsers.delete(userId);
                }
            }
        }, 30000); // Toutes les 30 secondes
    }

    // ==================== MÉTHODES DE NOTIFICATION ====================

    // Notification globale à tous les utilisateurs connectés
    notifyAll(eventType, data, excludeUserId = null) {
        const notification = this.createNotification(eventType, data);
        
        this.io.to(this.rooms.GLOBAL).emit('notification', notification);
        
        if (excludeUserId) {
            this.io.to(`user_${excludeUserId}`).emit('notification_exclude');
        }

        console.log(`📢 Notification globale envoyée: ${eventType}`);
    }

    // Notification aux administrateurs
    notifyAdmins(eventType, data) {
        const notification = this.createNotification(eventType, data, 'admin');
        this.io.to(this.rooms.ADMIN).emit('admin_notification', notification);
        console.log(`👨‍💼 Notification admin envoyée: ${eventType}`);
    }

    // Notification aux pharmaciens
    notifyPharmaciens(eventType, data) {
        const notification = this.createNotification(eventType, data, 'pharmacien');
        this.io.to(this.rooms.PHARMACIEN).emit('pharmacien_notification', notification);
        console.log(`💊 Notification pharmaciens envoyée: ${eventType}`);
    }

    // Notification à un utilisateur spécifique
    notifyUser(userId, eventType, data) {
        const notification = this.createNotification(eventType, data, 'user');
        this.io.to(`user_${userId}`).emit('user_notification', notification);
        console.log(`👤 Notification utilisateur envoyée: ${eventType} -> ${userId}`);
    }

    // Notification à une room spécifique
    notifyRoom(roomName, eventType, data) {
        const notification = this.createNotification(eventType, data, 'room');
        this.io.to(roomName).emit('room_notification', notification);
        console.log(`🏠 Notification room envoyée: ${eventType} -> ${roomName}`);
    }

    // Notification d'alerte critique
    sendCriticalAlert(eventType, data, targetUsers = 'all') {
        const notification = this.createNotification(eventType, data, 'critical');
        notification.priority = 'high';
        notification.requiresAcknowledgment = true;

        switch (targetUsers) {
            case 'admins':
                this.io.to(this.rooms.ADMIN).emit('critical_alert', notification);
                break;
            case 'pharmaciens':
                this.io.to(this.rooms.PHARMACIEN).emit('critical_alert', notification);
                break;
            default:
                this.io.to(this.rooms.GLOBAL).emit('critical_alert', notification);
        }

        console.log(`🚨 Alerte critique envoyée: ${eventType}`);
    }

    // ==================== NOTIFICATIONS MÉTIER SPÉCIFIQUES ====================

    // Notification de stock faible/critique
    notifyStockAlert(stockData) {
        const data = {
            medicament: stockData.medicament_id,
            pharmacie: stockData.pharmacie_id,
            quantite_actuelle: stockData.quantite_actuelle,
            seuil_alerte: stockData.seuil_alerte,
            statut: stockData.statut_stock
        };

        if (stockData.statut_stock === 'critique' || stockData.statut_stock === 'rupture') {
            this.sendCriticalAlert('stock_critique', data, 'pharmaciens');
        } else {
            this.notifyPharmaciens('stock_faible', data);
        }
    }

    // Notification de nouvelle commande
    notifyNewOrder(orderData) {
        this.notifyPharmaciens('nouvelle_commande', {
            commande_id: orderData._id,
            client: orderData.client_id,
            total: orderData.total,
            statut: orderData.statut,
            created_at: orderData.created_date
        });
    }

    // Notification de changement de garde
    notifyGardeChange(gardeData, changeType) {
        const data = {
            garde_id: gardeData._id,
            pharmacie: gardeData.pharmacie_id,
            type_garde: gardeData.type_garde,
            date_debut: gardeData.date_debut,
            date_fin: gardeData.date_fin,
            zone: gardeData.zone_couverture,
            change_type: changeType
        };

        // Notification publique pour les clients
        this.io.to(this.rooms.CLIENT).emit('garde_notification', {
            type: 'garde_change',
            data,
            public: true
        });

        // Notification privée pour les pharmaciens
        this.notifyPharmaciens('garde_change', data);
    }

    // Notification de vente importante
    notifyLargeSale(saleData) {
        if (saleData.total > 1000) { // Vente importante
            this.notifyAdmins('vente_importante', {
                vente_id: saleData._id,
                pharmacie: saleData.pharmacie_id,
                total: saleData.total,
                client: saleData.client_id,
                created_at: saleData.created_date
            });
        }
    }

    // ==================== UTILITAIRES ====================

    // Créer une notification formatée
    createNotification(eventType, data, category = 'general') {
        return {
            id: this.generateNotificationId(),
            type: eventType,
            category,
            data,
            timestamp: new Date(),
            read: false,
            priority: 'normal'
        };
    }

    // Générer un ID unique pour la notification
    generateNotificationId() {
        return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // Envoyer les notifications en attente à un utilisateur qui se connecte
    async sendPendingNotifications(socket) {
        // Ici on pourrait récupérer les notifications non lues depuis la base de données
        // Pour l'instant, on envoie juste un message de bienvenue
        socket.emit('welcome', {
            message: `Bienvenue ${socket.userInfo.nom}!`,
            timestamp: new Date(),
            onlineUsers: this.connectedUsers.size
        });
    }

    // Marquer une notification comme lue
    markNotificationAsRead(userId, notificationId) {
        // Ici on mettrait à jour la base de données
        console.log(`✅ Notification ${notificationId} marquée comme lue pour l'utilisateur ${userId}`);
    }

    // Obtenir le nombre d'utilisateurs connectés
    getOnlineUsersCount() {
        return this.connectedUsers.size;
    }

    // Obtenir les utilisateurs connectés par rôle
    getUsersByRole(role) {
        return Array.from(this.connectedUsers.values())
            .filter(user => user.userInfo.role === role)
            .map(user => user.userInfo);
    }

    // Vérifier si un utilisateur est connecté
    isUserOnline(userId) {
        return this.connectedUsers.has(userId);
    }

    // Déconnecter un utilisateur spécifique (admin only)
    disconnectUser(userId, reason = 'Déconnexion administrative') {
        const user = this.connectedUsers.get(userId);
        if (user) {
            this.io.to(user.socketId).emit('force_disconnect', { reason });
            this.io.sockets.sockets.get(user.socketId)?.disconnect(true);
        }
    }
}

// Singleton instance
const notificationService = new NotificationService();

export default notificationService;