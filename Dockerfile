# Phục vụ thư mục public/ (file tĩnh) bằng nginx, lắng nghe cổng 8080 theo yêu cầu của Cloud Run.
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY public/ /usr/share/nginx/html/
EXPOSE 8080
