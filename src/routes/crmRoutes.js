import { 
    addNewContact, 
    getContacts, 
    getContactWithID, 
    updateContact,
    deleteContact 
} from '../controllers/crmController';
import { 
    addNewRegister, 
    getRegisters, 
    getRegisterWithID, 
    updateRegister,
    deleteRegister 
} from '../controllers/registerController';

const routes = (app) => {
    app.route('/contact')
    .get((req, res, next) => {
        // middleware
        console.log(`Request from: ${req.originalUrl}`)
        console.log(`Request type: ${req.method}`)
        next();
    }, getContacts)
    
    // POST endpoint
    .post(addNewContact);

    app.route('/contact/:contactId')
    // get specific contact
    .get(getContactWithID)
    
    // put request
    .put(updateContact)

    // delete request
    .delete(deleteContact);


app.route('/register')
    .get((req, res, next) => {
        // middleware
        console.log(`Request from: ${req.originalUrl}`)
        console.log(`Request type: ${req.method}`)
        next();
    }, getRegisters)
    
    // POST endpoint
    .post(addNewRegister);

    app.route('/register/:registerId')
    // get specific contact
    .get(getRegisterWithID)
    
    // put request
    .put(updateRegister)

    // delete request
    .delete(deleteRegister);
}






export default routes;
