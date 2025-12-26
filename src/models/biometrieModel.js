import mongoose from 'mongoose';
import crypto from 'crypto';

const { Schema } = mongoose;

// Schéma pour les données biométriques
const DonneesBiometriquesSchema = new Schema({
    // Référence utilisateur
    utilisateur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: 'L\'ID utilisateur est requis',
        unique: true
    },
    
    // Empreintes digitales
    empreintes_digitales: [{
        doigt: {
            type: String,
            enum: [
                'pouce_droit', 'index_droit', 'majeur_droit', 'annulaire_droit', 'auriculaire_droit',
                'pouce_gauche', 'index_gauche', 'majeur_gauche', 'annulaire_gauche', 'auriculaire_gauche'
            ],
            required: true
        },
        
        // Template d'empreinte (hashé et chiffré)
        template_hash: {
            type: String,
            required: true
        },
        
        // Métadonnées de capture
        metadonnees_capture: {
            qualite_image: {
                type: Number,
                min: 0,
                max: 100
            },
            resolution_dpi: Number,
            algorithme_extraction: String,
            appareil_capture: String,
            date_capture: {
                type: Date,
                default: Date.now
            }
        },
        
        // Configuration de sécurité
        niveau_securite: {
            type: String,
            enum: ['standard', 'eleve', 'maximum'],
            default: 'eleve'
        },
        
        // Statistiques d'utilisation
        statistiques: {
            nombre_utilisations: {
                type: Number,
                default: 0
            },
            derniere_utilisation: Date,
            taux_reconnaissance: {
                type: Number,
                default: 0,
                min: 0,
                max: 100
            },
            tentatives_echouees: {
                type: Number,
                default: 0
            }
        },
        
        // État de l'empreinte
        statut: {
            type: String,
            enum: ['active', 'inactive', 'compromise', 'expiree'],
            default: 'active'
        },
        
        date_expiration: Date,
        date_creation: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Reconnaissance faciale
    reconnaissance_faciale: {
        // Template facial (encodage vectoriel chiffré)
        template_facial: String,
        
        // Points caractéristiques
        points_caracteristiques: [{
            nom: String,
            coordonnees: {
                x: Number,
                y: Number
            },
            fiabilite: Number
        }],
        
        // Métadonnées de capture
        metadonnees_capture: {
            qualite_image: Number,
            resolution: {
                largeur: Number,
                hauteur: Number
            },
            eclairage: {
                type: String,
                enum: ['bon', 'moyen', 'faible']
            },
            angle_visage: {
                pitch: Number,
                yaw: Number,
                roll: Number
            },
            distance_camera: Number,
            algorithme_detection: String,
            date_capture: {
                type: Date,
                default: Date.now
            }
        },
        
        // Images de référence (hashées)
        images_reference: [{
            image_hash: String,
            angle: String,
            eclairage: String,
            qualite: Number,
            date_prise: Date
        }],
        
        // Configuration anti-usurpation
        anti_usurpation: {
            detection_vivacite: {
                type: Boolean,
                default: true
            },
            analyse_3d: {
                type: Boolean,
                default: false
            },
            detection_mouvement: {
                type: Boolean,
                default: true
            }
        },
        
        // Statistiques
        statistiques: {
            nombre_authentifications: {
                type: Number,
                default: 0
            },
            taux_reconnaissance: Number,
            derniere_authentification: Date,
            tentatives_echouees: {
                type: Number,
                default: 0
            }
        },
        
        statut: {
            type: String,
            enum: ['active', 'inactive', 'en_formation', 'compromise'],
            default: 'en_formation'
        },
        
        date_derniere_mise_a_jour: Date
    },
    
    // Reconnaissance vocale (optionnel)
    reconnaissance_vocale: {
        // Empreinte vocale
        empreinte_vocale: String,
        
        // Phrases d'entraînement
        phrases_entrainement: [{
            phrase: String,
            template_vocal: String,
            qualite_enregistrement: Number,
            date_enregistrement: Date
        }],
        
        // Paramètres vocaux
        parametres_vocaux: {
            frequence_fondamentale: Number,
            formants: [Number],
            cadence_parole: Number,
            accent_detecte: String
        },
        
        statut: {
            type: String,
            enum: ['active', 'inactive', 'en_formation'],
            default: 'inactive'
        }
    },
    
    // Configuration générale
    configuration: {
        // Méthodes activées
        methodes_activees: {
            empreinte_digitale: {
                type: Boolean,
                default: true
            },
            reconnaissance_faciale: {
                type: Boolean,
                default: false
            },
            reconnaissance_vocale: {
                type: Boolean,
                default: false
            }
        },
        
        // Mode d'authentification
        mode_authentification: {
            type: String,
            enum: ['simple', 'multi_facteur', 'adaptatif'],
            default: 'simple'
        },
        
        // Seuils de confiance
        seuils_confiance: {
            empreinte_min: {
                type: Number,
                default: 0.75,
                min: 0.5,
                max: 1.0
            },
            visage_min: {
                type: Number,
                default: 0.80,
                min: 0.6,
                max: 1.0
            },
            voix_min: {
                type: Number,
                default: 0.70,
                min: 0.5,
                max: 1.0
            }
        },
        
        // Paramètres de sécurité
        securite: {
            chiffrement_templates: {
                type: Boolean,
                default: true
            },
            stockage_local_uniquement: {
                type: Boolean,
                default: true
            },
            duree_validite_session: {
                type: Number,
                default: 28800 // 8 heures en secondes
            },
            blocage_apres_echecs: {
                type: Number,
                default: 5
            },
            duree_blocage: {
                type: Number,
                default: 900 // 15 minutes en secondes
            }
        }
    },
    
    // Historique des authentifications
    historique_authentifications: [{
        date_tentative: {
            type: Date,
            default: Date.now
        },
        methode_utilisee: {
            type: String,
            enum: ['empreinte_digitale', 'reconnaissance_faciale', 'reconnaissance_vocale']
        },
        resultat: {
            type: String,
            enum: ['succes', 'echec', 'erreur_systeme']
        },
        score_confiance: Number,
        details_echec: String,
        appareil_utilise: String,
        adresse_ip: String,
        localisation: {
            latitude: Number,
            longitude: Number,
            ville: String,
            pays: String
        },
        duree_authentification: Number, // en millisecondes
        pharmacie_id: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        }
    }],
    
    // Dispositifs enregistrés
    dispositifs_enregistres: [{
        identifiant_dispositif: {
            type: String,
            required: true
        },
        nom_dispositif: String,
        type_dispositif: {
            type: String,
            enum: ['smartphone', 'tablette', 'scanner_empreinte', 'camera_faciale', 'ordinateur']
        },
        systeme_exploitation: String,
        version_application: String,
        date_enregistrement: {
            type: Date,
            default: Date.now
        },
        derniere_utilisation: Date,
        statut: {
            type: String,
            enum: ['actif', 'inactif', 'suspendu', 'revoque'],
            default: 'actif'
        },
        niveau_confiance: {
            type: String,
            enum: ['faible', 'moyen', 'eleve'],
            default: 'moyen'
        }
    }],
    
    // Métadonnées
    created_date: {
        type: Date,
        default: Date.now
    },
    updated_date: {
        type: Date,
        default: Date.now
    },
    derniere_synchronisation: Date,
    version_donnees: {
        type: Number,
        default: 1
    }
});

// Schéma pour les sessions biométriques
const SessionBiometriqueSchema = new Schema({
    // Référence utilisateur
    utilisateur_id: {
        type: Schema.Types.ObjectId,
        ref: 'Utilisateur',
        required: true
    },
    
    // Token de session unique
    token_session: {
        type: String,
        required: true,
        unique: true
    },
    
    // Informations de la session
    methodes_authentification: [{
        methode: String,
        score_confiance: Number,
        timestamp: Date
    }],
    
    score_confiance_global: {
        type: Number,
        required: true,
        min: 0,
        max: 1
    },
    
    // Dates importantes
    date_creation: {
        type: Date,
        default: Date.now
    },
    date_expiration: {
        type: Date,
        required: true
    },
    derniere_activite: {
        type: Date,
        default: Date.now
    },
    
    // Contexte de la session
    contexte: {
        adresse_ip: String,
        user_agent: String,
        localisation: {
            latitude: Number,
            longitude: Number
        },
        pharmacie_id: {
            type: Schema.Types.ObjectId,
            ref: 'Pharmacie'
        },
        appareil_id: String
    },
    
    // État de la session
    statut: {
        type: String,
        enum: ['active', 'expiree', 'revoquee', 'suspendue'],
        default: 'active'
    },
    
    // Activités pendant la session
    activites: [{
        action: String,
        timestamp: {
            type: Date,
            default: Date.now
        },
        details: String
    }]
});

// Index pour optimiser les performances
DonneesBiometriquesSchema.index({ utilisateur_id: 1 });
DonneesBiometriquesSchema.index({ 'empreintes_digitales.statut': 1 });
DonneesBiometriquesSchema.index({ 'historique_authentifications.date_tentative': -1 });

SessionBiometriqueSchema.index({ token_session: 1 });
SessionBiometriqueSchema.index({ utilisateur_id: 1, statut: 1 });
SessionBiometriqueSchema.index({ date_expiration: 1 });

// Méthodes pour les données biométriques
DonneesBiometriquesSchema.methods.ajouterEmpreinte = function(doigt, templateHash, metadonnees) {
    // Vérifier si l'empreinte pour ce doigt existe déjà
    const existingIndex = this.empreintes_digitales.findIndex(emp => emp.doigt === doigt);
    
    const nouvelleEmpreinte = {
        doigt: doigt,
        template_hash: templateHash,
        metadonnees_capture: metadonnees,
        date_creation: new Date()
    };
    
    if (existingIndex !== -1) {
        // Remplacer l'empreinte existante
        this.empreintes_digitales[existingIndex] = nouvelleEmpreinte;
    } else {
        // Ajouter nouvelle empreinte
        this.empreintes_digitales.push(nouvelleEmpreinte);
    }
    
    this.updated_date = new Date();
    return this.save();
};

DonneesBiometriquesSchema.methods.verifierEmpreinte = function(doigt, templateAVerifier) {
    const empreinte = this.empreintes_digitales.find(emp => 
        emp.doigt === doigt && emp.statut === 'active'
    );
    
    if (!empreinte) {
        return { succes: false, raison: 'Empreinte non trouvée' };
    }
    
    // Simulation de la vérification (dans la réalité, utiliser un SDK biométrique)
    const scoreConfiance = this._simulerVerificationEmpreinte(empreinte.template_hash, templateAVerifier);
    const seuil = this.configuration.seuils_confiance.empreinte_min;
    
    const succes = scoreConfiance >= seuil;
    
    // Mettre à jour les statistiques
    empreinte.statistiques.nombre_utilisations += 1;
    empreinte.statistiques.derniere_utilisation = new Date();
    
    if (succes) {
        empreinte.statistiques.taux_reconnaissance = 
            (empreinte.statistiques.taux_reconnaissance + scoreConfiance) / 2;
    } else {
        empreinte.statistiques.tentatives_echouees += 1;
    }
    
    this.save();
    
    return {
        succes: succes,
        score_confiance: scoreConfiance,
        seuil_utilise: seuil
    };
};

DonneesBiometriquesSchema.methods._simulerVerificationEmpreinte = function(templateOriginal, templateAVerifier) {
    // Simulation simple basée sur la similarité des hash
    // Dans la réalité, utiliser un algorithme de matching biométrique approprié
    const similarity = this._calculerSimilariteHash(templateOriginal, templateAVerifier);
    return Math.max(0, Math.min(1, similarity + Math.random() * 0.1 - 0.05));
};

DonneesBiometriquesSchema.methods._calculerSimilariteHash = function(hash1, hash2) {
    if (hash1 === hash2) return 1.0;
    
    // Calcul simple de distance de Hamming normalisée
    let differences = 0;
    const minLength = Math.min(hash1.length, hash2.length);
    
    for (let i = 0; i < minLength; i++) {
        if (hash1[i] !== hash2[i]) differences++;
    }
    
    return 1 - (differences / minLength);
};

DonneesBiometriquesSchema.methods.configurerReconnaissanceFaciale = function(templateFacial, metadonnees, pointsCaracteristiques) {
    this.reconnaissance_faciale = {
        template_facial: templateFacial,
        points_caracteristiques: pointsCaracteristiques,
        metadonnees_capture: metadonnees,
        statut: 'active',
        date_derniere_mise_a_jour: new Date(),
        statistiques: {
            nombre_authentifications: 0,
            taux_reconnaissance: 0,
            tentatives_echouees: 0
        }
    };
    
    this.configuration.methodes_activees.reconnaissance_faciale = true;
    this.updated_date = new Date();
    
    return this.save();
};

DonneesBiometriquesSchema.methods.enregistrerTentativeAuthentification = function(methode, resultat, scoreConfiance, details) {
    this.historique_authentifications.push({
        methode_utilisee: methode,
        resultat: resultat,
        score_confiance: scoreConfiance,
        details_echec: resultat === 'echec' ? details : null,
        duree_authentification: Date.now() - this._tempDebutAuth
    });
    
    // Garder seulement les 100 dernières tentatives
    if (this.historique_authentifications.length > 100) {
        this.historique_authentifications.splice(0, this.historique_authentifications.length - 100);
    }
    
    return this.save();
};

// Méthodes pour les sessions biométriques
SessionBiometriqueSchema.methods.etendreSession = function(dureeSupplementaire = 3600) {
    const nouvelleExpiration = new Date(this.date_expiration.getTime() + dureeSupplementaire * 1000);
    this.date_expiration = nouvelleExpiration;
    this.derniere_activite = new Date();
    
    return this.save();
};

SessionBiometriqueSchema.methods.ajouterActivite = function(action, details) {
    this.activites.push({
        action: action,
        details: details,
        timestamp: new Date()
    });
    
    this.derniere_activite = new Date();
    
    // Garder seulement les 50 dernières activités
    if (this.activites.length > 50) {
        this.activites.splice(0, this.activites.length - 50);
    }
    
    return this.save();
};

SessionBiometriqueSchema.methods.revoquer = function(raison) {
    this.statut = 'revoquee';
    this.ajouterActivite('revocation', raison);
    return this.save();
};

// Méthodes statiques
DonneesBiometriquesSchema.statics.obtenirStatistiquesAuthentification = function(utilisateurId, dateDebut, dateFin) {
    return this.aggregate([
        {
            $match: {
                utilisateur_id: mongoose.Types.ObjectId(utilisateurId),
                'historique_authentifications.date_tentative': {
                    $gte: dateDebut,
                    $lte: dateFin
                }
            }
        },
        {
            $unwind: '$historique_authentifications'
        },
        {
            $match: {
                'historique_authentifications.date_tentative': {
                    $gte: dateDebut,
                    $lte: dateFin
                }
            }
        },
        {
            $group: {
                _id: {
                    methode: '$historique_authentifications.methode_utilisee',
                    resultat: '$historique_authentifications.resultat'
                },
                nombre: { $sum: 1 },
                score_moyen: { $avg: '$historique_authentifications.score_confiance' }
            }
        }
    ]);
};

// Middleware pour nettoyage automatique des sessions expirées
SessionBiometriqueSchema.pre('save', function(next) {
    if (this.date_expiration < new Date() && this.statut === 'active') {
        this.statut = 'expiree';
    }
    next();
});

// Méthodes de chiffrement pour les templates
DonneesBiometriquesSchema.methods.chiffrerTemplate = function(template) {
    const algorithm = 'aes-256-gcm';
    const key = crypto.scryptSync(process.env.BIOMETRIC_KEY || 'default-key', 'salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipher(algorithm, key, iv);
    let encrypted = cipher.update(template, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
        encrypted: encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex')
    };
};

DonneesBiometriquesSchema.methods.dechiffrerTemplate = function(templateChiffre) {
    const algorithm = 'aes-256-gcm';
    const key = crypto.scryptSync(process.env.BIOMETRIC_KEY || 'default-key', 'salt', 32);
    
    const decipher = crypto.createDecipher(algorithm, key, Buffer.from(templateChiffre.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(templateChiffre.authTag, 'hex'));
    
    let decrypted = decipher.update(templateChiffre.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
};

export const DonneesBiometriques = mongoose.model('DonneesBiometriques', DonneesBiometriquesSchema);
export const SessionBiometrique = mongoose.model('SessionBiometrique', SessionBiometriqueSchema);

export { DonneesBiometriquesSchema, SessionBiometriqueSchema };