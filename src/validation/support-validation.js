import Joi from "joi";

const createSupportTicketSchema = Joi.object({
    subject: Joi.string().trim().min(1).required().messages({
        "string.empty": "Subjek dan isi pesan bantuan tidak boleh kosong.",
        "string.min": "Subjek dan isi pesan bantuan tidak boleh kosong.",
        "any.required": "Subjek dan isi pesan bantuan tidak boleh kosong."
    }),
    message: Joi.string().trim().min(1).required().messages({
        "string.empty": "Subjek dan isi pesan bantuan tidak boleh kosong.",
        "string.min": "Subjek dan isi pesan bantuan tidak boleh kosong.",
        "any.required": "Subjek dan isi pesan bantuan tidak boleh kosong."
    })
}).messages({
    "object.unknown": "Data yang dimasukkan tidak valid."
});

export { createSupportTicketSchema };
