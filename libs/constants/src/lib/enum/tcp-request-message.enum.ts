enum INVOICE {
  CREATE = 'invoice.create',
  GET_ALL = 'invoice.get_all',
  GET_BY_ID = 'invoice.get_by_id',
  GET_BY_LOOKUP_TOKEN = 'invoice.get_by_lookup_token',
  CREATE_PUBLIC_PAYMENT_LINK = 'invoice.create_public_payment_link',
  CREATE_DISPUTE = 'invoice.create_dispute',
  RESOLVE_DISPUTE = 'invoice.resolve_dispute',
  CREATE_FEEDBACK = 'invoice.create_feedback',
  GET_FEEDBACKS = 'invoice.get_feedbacks',
  GET_SUMMARY = 'invoice.get_summary',
  UPDATE_BY_ID = 'invoice.update_by_id',
  DELETE_BY_ID = 'invoice.delete_by_id',
  CANCEL_BY_ID = 'invoice.cancel_by_id',
  SEND = 'invoice.send',
  UPDATE_INVOICE_PAID = 'invoice.update_invoice_paid',
}

enum PRODUCT {
  CREATE = 'product.create',
  GET_LIST = 'product.get_list',
  GET_BY_ID = 'product.get_by_id',
  GET_BY_IDS = 'product.get_by_ids',
  UPDATE_BY_ID = 'product.update_by_id',
  DELETE_BY_ID = 'product.delete_by_id',
}

enum USER {
  CREATE = 'user.create',
  GET_ALL = 'user.get_all',
  GET_BY_ID = 'user.get_by_id',
  GET_BY_USER_ID = 'user.get_by_user_id',
}

enum KEYCLOAK {
  CREATE_USER = 'keycloak.create_user',
}

enum AUTHORIZER {
  LOGIN = 'authorizer.login',
  REFRESH_TOKEN = 'authorizer.refresh_token',
  VERIFY_USER_TOKEN = 'authorizer.verify_user_token',
}

enum PDF_GENERATOR {
  CREATE_INVOICE_PDF = 'pdf_generator.create_invoice_pdf',
}

enum MEDIA {
  UPLOAD_FILE = 'media.upload_file',
}

export const TCP_REQUEST_MESSAGE = {
  INVOICE,
  PRODUCT,
  USER,
  KEYCLOAK,
  AUTHORIZER,
  PDF_GENERATOR,
  MEDIA,
};
