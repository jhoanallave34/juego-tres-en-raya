# Imagen base con servidor web
FROM nginx:latest

# Copiar los archivos del juego al servidor Nginx
COPY . /usr/share/nginx/html

# Exponer el puerto 80
EXPOSE 80
