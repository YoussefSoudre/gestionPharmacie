import mongoose from 'mongoose';

const Schema = mongoose.Schema;

export const RegisterSchema = new Schema({


    firstName: {
        type: String,
        required: 'Enter a first name'
    },
    lastName:  {
        type: String,
        required: 'Enter a first name'
    },
    username:  {
        type: String,
        required: 'Enter a first name'
    },
    password:  {
        type: String,
        required: 'Enter a first name'
    },
    confirmPassword:  {
        type: String,
        required: 'Enter a first name'
    },
    companyName:  {
        type: String,
        required: 'Enter a first name'
    },
    gender:  {
        type: String,
        required: 'Enter a first name'
    },
    birthDate:  {
        type: String,
        required: 'Enter a first name'
    },
});
