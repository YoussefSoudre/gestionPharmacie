import mongoose from 'mongoose';
import { LogSchema } from '../models/logModel.js';

const Log = mongoose.model('Log', LogSchema);

// Middleware pour logger toutes les actions utilisateur
export const loggerMiddleware = (action, description) => {
    return async (req, res, next) => {
        const startTime = Date.now();
        
        // Capturer la réponse originale
        const originalSend = res.send;
        const originalJson = res.json;
        
        let responseData = null;
        let statusCode = 200;

        // Override de res.json pour capturer les données
        res.json = function(data) {
            responseData = data;
            statusCode = res.statusCode;
            return originalJson.call(this, data);
        };

        // Override de res.send pour capturer les données
        res.send = function(data) {
            if (!responseData) {
                responseData = data;
                statusCode = res.statusCode;
            }
            return originalSend.call(this, data);
        };

        // Continuer avec le traitement
        next();

        // Logger après le traitement de la requête
        res.on('finish', async () => {
            try {
                const duration = Date.now() - startTime;
                const niveau = statusCode >= 400 ? (statusCode >= 500 ? 'error' : 'warn') : 'info';
                
                const logOptions = {
                    ip: req.ip || req.connection.remoteAddress,
                    userAgent: req.get('User-Agent'),
                    method: req.method,
                    url: req.originalUrl,
                    statusCode,
                    duration,
                    level: niveau,
                    sessionId: req.sessionID,
                    metadata: {
                        body: req.method !== 'GET' ? req.body : undefined,
                        params: req.params,
                        query: req.query,
                        responseData: statusCode >= 400 ? responseData : undefined
                    }
                };

                // Déterminer l'entité concernée si possible
                if (req.params) {
                    if (req.params.pharmacieId) {
                        logOptions.pharmacieId = req.params.pharmacieId;
                    }
                    if (req.params.medicamentId) {
                        logOptions.entityType = 'Medicament';
                        logOptions.entityId = req.params.medicamentId;
                    }
                    if (req.params.venteId) {
                        logOptions.entityType = 'Vente';
                        logOptions.entityId = req.params.venteId;
                    }
                    if (req.params.commandeId) {
                        logOptions.entityType = 'Commande';
                        logOptions.entityId = req.params.commandeId;
                    }
                }

                if (statusCode >= 400) {
                    logOptions.error = {
                        message: responseData?.message || 'Erreur inconnue',
                        code: responseData?.code
                    };
                }

                const utilisateurId = req.user ? req.user._id : null;
                const finalDescription = typeof description === 'function' 
                    ? description(req, res, responseData) 
                    : description || `${req.method} ${req.originalUrl}`;

                await Log.creerLog(utilisateurId, action, finalDescription, logOptions);
            } catch (error) {
                console.error('Erreur lors de la création du log:', error);
            }
        });
    };
};

// Middleware spécialisé pour les actions critiques
export const auditLogger = (action, entityType) => {
    return async (req, res, next) => {
        const originalData = req.body;
        
        // Capturer les données avant modification pour les audits
        let beforeData = null;
        if (req.method === 'PUT' || req.method === 'DELETE') {
            try {
                const entityId = req.params.id || req.params.medicamentId || req.params.venteId || req.params.commandeId;
                if (entityId && entityType) {
                    const Model = mongoose.model(entityType);
                    beforeData = await Model.findById(entityId);
                }
            } catch (error) {
                // Ignore les erreurs de récupération des données avant
            }
        }

        // Ajouter les données d'audit à la requête
        req.auditData = {
            action,
            entityType,
            beforeData,
            originalData
        };

        next();
    };
};